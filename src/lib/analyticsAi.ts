import { pool } from "@/lib/db";
import { rangeLabel, type RangeKey } from "@/lib/analyticsClassify";
import { getFirstPartyReport } from "@/lib/analyticsReports";
import { getCachedSources } from "@/lib/analyticsSources";

// On-demand AI summary of the analytics for one range. Runs only when the
// owner clicks "Generate summary", in the background (a slow model must not
// hit the edge proxy's ~100s request limit), and the console polls the row.
// Only aggregated numbers are sent: no contact names, emails or sessions.

export const AI_PROVIDERS = {
  openai: { label: "OpenAI", keyEnv: "OPENAI_API_KEY" },
  anthropic: { label: "Claude", keyEnv: "ANTHROPIC_API_KEY" },
  gemini: { label: "Gemini", keyEnv: "GEMINI_API_KEY" },
} as const;
export type AiProvider = keyof typeof AI_PROVIDERS;
type ModelOption = { provider: AiProvider; model: string; label: string };

export function isAiProvider(v: unknown): v is AiProvider {
  return typeof v === "string" && v in AI_PROVIDERS;
}

// A short, deliberately inexpensive list (Dec 2026 prices per 1M tokens,
// input / output). A summary is ~10k tokens in and ~1k out, so Luna costs
// about $0.002 per summary, Terra ~$0.02, Sol ~$0.04. Flagship models
// (e.g. gpt-6.3-astra at $8 / $40) are left out on purpose. First = default.
const MODELS: ModelOption[] = [
  { provider: "openai", model: "gpt-6-luna", label: "OpenAI GPT-6 Luna (cheapest, ~$0.002)" },
  { provider: "openai", model: "gpt-6.1-terra", label: "OpenAI GPT-6.1 Terra (balanced, ~$0.02)" },
  { provider: "openai", model: "gpt-6.2-sol", label: "OpenAI GPT-6.2 Sol (best of the three, ~$0.04)" },
  { provider: "anthropic", model: "claude-haiku-4-5", label: "Claude Haiku 4.5 (low cost)" },
];

/** Model choices for the console, only for providers whose key is set. */
export async function availableAiModels(): Promise<ModelOption[]> {
  return MODELS.filter((m) => !!process.env[AI_PROVIDERS[m.provider].keyEnv]);
}

export async function isModelFor(provider: AiProvider, model: unknown): Promise<boolean> {
  return (await availableAiModels()).some((m) => m.provider === provider && m.model === model);
}

function trimArrays(value: unknown, max = 10): unknown {
  if (Array.isArray(value)) return value.slice(0, max).map((v) => trimArrays(v, max));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, trimArrays(v, max)]));
  }
  return value;
}

const SYSTEM = `You are a senior growth analyst for a small online business (courses, a blog, free guides, an email list).
You receive website analytics as JSON: first-party tracking (our own, the most accurate source, already excluding the owner's test visits),
plus saved copies from Google Analytics 4, Search Console, Bing and Yandex when available.
Write a short, plain-English briefing for the owner, who is not an analyst.
Structure:
1. What happened (3 to 5 bullets, with the key numbers and the change vs the previous period).
2. Where people came from and what worked (channels, countries, landing pages and site sections that converted).
3. Where people dropped off (bounce, low scroll, exit pages, funnel steps with the biggest loss).
4. Search (queries with many impressions but low click rate are opportunities).
5. Do this next (3 to 5 specific, prioritised actions).
Rules: be concrete and use the numbers. If data is thin (few sessions), say so instead of over-reading it.
If sources disagree (for example GA4 vs first-party), say which to trust and why (first-party counts real browsers, GA4 is blocked by ad blockers).
Never use em dashes. Use simple, conversational, active voice. Use markdown headings and bullets. Keep it under 450 words.`;

async function callModel(provider: AiProvider, model: string, prompt: string): Promise<string> {
  const key = process.env[AI_PROVIDERS[provider].keyEnv];
  if (!key) throw new Error(`${AI_PROVIDERS[provider].label} API key (${AI_PROVIDERS[provider].keyEnv}) is not configured.`);
  const signal = AbortSignal.timeout(240_000);

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 2000, system: SYSTEM, messages: [{ role: "user", content: prompt }] }),
      signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Claude API ${res.status}`);
    return (data.content || []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("\n");
  }
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }],
        // Reasoning models think before answering; "low" keeps a summary to
        // well under a minute without hurting this kind of writing.
        ...(/^(gpt-5|o\d)/.test(model) ? { reasoning_effort: "low" } : {}),
      }),
      signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API ${res.status}`);
    return data.choices?.[0]?.message?.content || "";
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini API ${res.status}`);
  return (data.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
}

async function buildPrompt(range: RangeKey) {
  const [report, external] = await Promise.all([getFirstPartyReport(range), getCachedSources(range)]);
  const payload = {
    period: rangeLabel(range),
    bounds: report.bounds,
    trackingSince: report.trackingSince,
    firstParty: trimArrays({ ...report, insights: undefined }, 12),
    external: trimArrays(
      Object.fromEntries(Object.entries(external).map(([k, v]) => [k, v.error && !v.fetchedAt ? { unavailable: v.error } : v])),
      12,
    ),
  };
  return `Analytics for ${rangeLabel(range)} (${report.bounds.startDate} to ${report.bounds.endDate}, India time):\n\n${JSON.stringify(payload)}`;
}

/** Creates the job row and returns at once; the model call continues in the
 * background of this long-running server process. */
export async function startSummary(range: RangeKey, provider: AiProvider, model: string) {
  const { rows } = await pool.query(
    "INSERT INTO analytics_ai_summaries (range_key, provider, model, status) VALUES ($1, $2, $3, 'running') RETURNING id",
    [range, provider, model],
  );
  const id = Number(rows[0].id);
  void (async () => {
    try {
      const text = await callModel(provider, model, await buildPrompt(range));
      if (!text.trim()) throw new Error("The model returned an empty answer.");
      await pool.query("UPDATE analytics_ai_summaries SET status = 'done', summary = $2 WHERE id = $1", [id, text]);
      // One summary per period: the new one replaces older and failed ones.
      await pool.query("DELETE FROM analytics_ai_summaries WHERE range_key = $1 AND id <> $2", [range, id]);
    } catch (e) {
      await pool.query("UPDATE analytics_ai_summaries SET status = 'failed', error = $2 WHERE id = $1", [
        id, (e instanceof Error ? e.message : "Summary failed").slice(0, 500),
      ]).catch(() => {});
    }
  })();
  return id;
}

type SummaryRow = { id: number; range_key: string; provider: string; model: string; summary: string | null; status: string; error: string | null; created_at: Date };

function shape(r: SummaryRow) {
  // A job that died with its container never finishes; report it as failed.
  const stuck = r.status === "running" && Date.now() - new Date(r.created_at).getTime() > 5 * 60_000;
  return {
    id: r.id, range: r.range_key, provider: r.provider, model: r.model,
    summary: r.summary, status: stuck ? "failed" : r.status,
    error: stuck ? "The summary did not finish. Please try again." : r.error,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function deleteSummary(id: number) {
  await pool.query("DELETE FROM analytics_ai_summaries WHERE id = $1", [id]);
}

export async function getSummary(id: number) {
  const { rows } = await pool.query<SummaryRow>("SELECT * FROM analytics_ai_summaries WHERE id = $1", [id]);
  return rows[0] ? shape(rows[0]) : null;
}

/** The newest finished summary for the range, or a job still running. */
export async function latestSummary(range: RangeKey) {
  const { rows } = await pool.query<SummaryRow>(
    `SELECT * FROM analytics_ai_summaries WHERE range_key = $1 AND status IN ('done', 'running')
     ORDER BY created_at DESC LIMIT 1`,
    [range],
  );
  return rows[0] ? shape(rows[0]) : null;
}
