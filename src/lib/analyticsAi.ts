import { pool } from "@/lib/db";
import { RANGE_LABELS, type RangeKey } from "@/lib/analyticsClassify";
import { getFirstPartyReport } from "@/lib/analyticsReports";
import { getCachedSources } from "@/lib/analyticsSources";

// On-demand AI summary of the analytics for one range. Runs only when the
// owner clicks "Summarize". Only aggregated numbers are sent to the model:
// no contact names, emails or session-level rows.

export const AI_PROVIDERS = {
  anthropic: { label: "Claude", keyEnv: "ANTHROPIC_API_KEY", modelEnv: "ANALYTICS_AI_MODEL_ANTHROPIC", model: "claude-sonnet-5" },
  openai: { label: "OpenAI", keyEnv: "OPENAI_API_KEY", modelEnv: "ANALYTICS_AI_MODEL_OPENAI", model: "gpt-5-mini" },
  gemini: { label: "Gemini", keyEnv: "GEMINI_API_KEY", modelEnv: "ANALYTICS_AI_MODEL_GEMINI", model: "gemini-2.5-flash" },
} as const;
export type AiProvider = keyof typeof AI_PROVIDERS;

export function isAiProvider(v: unknown): v is AiProvider {
  return typeof v === "string" && v in AI_PROVIDERS;
}

export function availableAiProviders(): AiProvider[] {
  return (Object.keys(AI_PROVIDERS) as AiProvider[]).filter((p) => !!process.env[AI_PROVIDERS[p].keyEnv]);
}

function trimArrays(value: unknown, max = 10): unknown {
  if (Array.isArray(value)) return value.slice(0, max).map((v) => trimArrays(v, max));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, trimArrays(v, max)]));
  }
  return value;
}

const SYSTEM = `You are a senior growth analyst for a small online business (courses, a blog, free guides, an email list).
You receive website analytics as JSON: first-party tracking (our own, the most accurate source, already excluding the owner's visits),
plus saved copies from Google Analytics 4, Search Console, Bing, Yandex and Microsoft Clarity when available.
Write a short, plain-English briefing for the owner, who is not an analyst.
Structure:
1. What happened (3 to 5 bullets, with the key numbers and the change vs the previous period).
2. Where people came from and what worked (channels, countries, landing pages that converted).
3. Where people dropped off (bounce, low scroll, exit pages, funnel steps with the biggest loss).
4. Search (queries with many impressions but low click rate are opportunities).
5. Do this next (3 to 5 specific, prioritised actions).
Rules: be concrete and use the numbers. If data is thin (few sessions), say so instead of over-reading it.
If sources disagree (for example GA4 vs first-party), say which to trust and why (first-party counts real browsers, GA4 is blocked by ad blockers).
Never use em dashes. Use simple, conversational, active voice. Use markdown headings and bullets.`;

async function callModel(provider: AiProvider, prompt: string): Promise<{ text: string; model: string }> {
  const cfg = AI_PROVIDERS[provider];
  const key = process.env[cfg.keyEnv];
  if (!key) throw new Error(`${cfg.label} API key (${cfg.keyEnv}) is not configured.`);
  const model = process.env[cfg.modelEnv] || cfg.model;
  const signal = AbortSignal.timeout(90_000);

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 2000, system: SYSTEM, messages: [{ role: "user", content: prompt }] }),
      signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Claude API ${res.status}`);
    return { text: (data.content || []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("\n"), model };
  }
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }] }),
      signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API ${res.status}`);
    return { text: data.choices?.[0]?.message?.content || "", model };
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini API ${res.status}`);
  return { text: (data.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join(""), model };
}

export async function summarizeAnalytics(range: RangeKey, provider: AiProvider) {
  const [report, external] = await Promise.all([getFirstPartyReport(range), getCachedSources(range)]);
  const payload = {
    period: RANGE_LABELS[range],
    bounds: report.bounds,
    trackingSince: report.trackingSince,
    firstParty: trimArrays({ ...report, insights: undefined }, 12),
    external: trimArrays(
      Object.fromEntries(Object.entries(external).map(([k, v]) => [k, v.error && !v.fetchedAt ? { unavailable: v.error } : v])),
      12,
    ),
  };
  const prompt = `Analytics for ${RANGE_LABELS[range]} (${report.bounds.startDate} to ${report.bounds.endDate}, India time):\n\n${JSON.stringify(payload)}`;
  const { text, model } = await callModel(provider, prompt);
  const saved = await pool.query(
    "INSERT INTO analytics_ai_summaries (range_key, provider, model, summary) VALUES ($1, $2, $3, $4) RETURNING id, created_at",
    [range, provider, model, text],
  );
  return { id: saved.rows[0].id as number, range, provider, model, summary: text, createdAt: new Date(saved.rows[0].created_at).toISOString() };
}

export async function latestSummary(range: RangeKey) {
  const { rows } = await pool.query(
    "SELECT id, range_key, provider, model, summary, created_at FROM analytics_ai_summaries WHERE range_key = $1 ORDER BY created_at DESC LIMIT 1",
    [range],
  );
  const r = rows[0];
  return r ? { id: r.id, range: r.range_key, provider: r.provider, model: r.model, summary: r.summary, createdAt: new Date(r.created_at).toISOString() } : null;
}
