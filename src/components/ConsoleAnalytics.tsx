"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { countryName } from "@/lib/countries";
import { HourlyChart, SearchDailyChart, TrafficDailyChart } from "@/components/ConsoleAnalyticsCharts";

// ── Types (mirror src/lib/analyticsReports.ts) ──────────────────────────
type RangeKey = "today" | "yesterday" | "7d" | "28d" | "90d";
const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "7 days" },
  { key: "28d", label: "28 days" },
  { key: "90d", label: "90 days" },
];

type Kpis = {
  sessions: number; visitors: number; newVisitors: number; engagedSessions: number; bounceRate: number;
  pageviews: number; avgEngagedSeconds: number; leads: number; knownContacts: number; conversionRate: number;
};
type Outcomes = { newContacts: number; enrollments: number; purchases: number; revenueInr: number; revenueUsd: number };
type Group = { key: string; sessions: number; visitors: number; engagedRate: number; avgSeconds: number; leads: number; conversionRate: number; label?: string };
type PageRow = { path: string; views: number; visitors: number; avgReadSeconds: number; avgScroll: number; readThroughRate: number; exits: number; exitRate: number; leads: number };
type ClickRow = { type: string; target: string | null; label: string | null; clicks: number; sessions: number; onPath: string | null };
type Step = { step: string; count: number };
type Insight = { level: "good" | "warn" | "info"; title: string; detail: string };
type Report = {
  range: RangeKey;
  bounds: { startDate: string; endDate: string };
  trackingSince: string | null;
  kpis: { current: Kpis; previous: Kpis };
  outcomes: { current: Outcomes; previous: Outcomes };
  channels: Group[]; sources: Group[]; campaigns: Group[]; countries: Group[]; cities: Group[];
  landingPages: Group[]; pages: PageRow[]; clicks: ClickRow[]; devices: Group[]; browsers: Group[];
  daily: { day: string; sessions: number; visitors: number; leads: number }[];
  hourly: { hour: number; sessions: number }[];
  contactFunnel: Step[]; siteFunnel: Step[];
  insights: Insight[];
};
type Ext = Record<string, unknown> & { error?: string; fetchedAt?: string; stale?: boolean; note?: string };
type Settings = {
  clarityProjectId: string; clarityApiToken: boolean; yandexOauthToken: boolean; yandexHostId: string; yandexRelayUrl: string;
  bingApiKey: boolean; googleServiceAccount: boolean; ai: Record<string, boolean>;
};
type Summary = { provider: string; model: string; summary: string; createdAt: string } | null;
type Payload = {
  range: RangeKey; report: Report; external: Record<string, Ext>; settings: Settings; summary: Summary;
  aiProviders: { id: string; label: string }[]; me: { ip: string | null; ipExcluded: boolean };
};
type SessionRow = {
  id: string; startedAt: string; channelLabel: string; source: string | null; campaign: string | null; landingPath: string | null; exitPath: string | null;
  country: string | null; city: string | null; device: string | null; browser: string | null; pageviews: number; engagedSeconds: number; maxScroll: number;
  leadType: string | null; isNewVisitor: boolean; contactId: number | null; contactEmail: string | null; contactName: string | null;
};
type SessionDetail = {
  pageviews: { id: string; path: string; title: string | null; at: string; seconds: number; scroll: number }[];
  events: { at: string; type: string; path: string | null; target: string | null; label: string | null }[];
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "traffic", label: "Traffic" },
  { key: "pages", label: "Pages & clicks" },
  { key: "journeys", label: "Visitor journeys" },
  { key: "funnel", label: "Funnel" },
  { key: "search", label: "Search engines" },
  { key: "tools", label: "GA4 & Clarity" },
  { key: "settings", label: "Settings" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

// ── Formatting ──────────────────────────────────────────────────────────
const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-IN");
const pct = (r: number | null | undefined, digits = 1) => `${((r ?? 0) * 100).toFixed(digits)}%`;
function dur(sec: number) {
  if (!sec) return "0s";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m ? `${m}m ${s}s` : `${s}s`;
}
function ago(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
function istTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
function delta(cur: number, prev: number, invert = false) {
  if (!prev) return cur ? { text: "new", tone: "text-ink-soft" } : null;
  const d = Math.round(((cur - prev) / prev) * 100);
  if (d === 0) return { text: "no change", tone: "text-ink-soft" };
  const good = invert ? d < 0 : d > 0;
  return { text: `${d > 0 ? "+" : ""}${d}%`, tone: good ? "text-emerald-700" : "text-red-600" };
}

// ── Small building blocks ───────────────────────────────────────────────
function Card({ title, children, action, className = "" }: { title?: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-paper p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-display text-lg font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Kpi({ label, value, cur, prev, invert, hint }: { label: string; value: string; cur?: number; prev?: number; invert?: boolean; hint?: string }) {
  const d = cur !== undefined && prev !== undefined ? delta(cur, prev, invert) : null;
  return (
    <div className="rounded-2xl border border-line bg-paper p-4" title={hint}>
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {d && <p className={`mt-0.5 text-xs ${d.tone}`}>{d.text} vs previous</p>}
    </div>
  );
}

function Table({ columns, rows, empty = "No data yet for this period." }: { columns: { label: string; align?: "right" }[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-soft">{empty}</p>;
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-sm">
        <thead className="border-b border-line text-xs text-ink-soft">
          <tr>{columns.map((c) => <th key={c.label} className={`px-2 py-2 font-medium ${c.align === "right" ? "text-right" : ""}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              {row.map((cell, j) => <td key={j} className={`px-2 py-2 align-top ${columns[j]?.align === "right" ? "text-right tabular-nums" : "break-words"}`}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Bars({ steps }: { steps: Step[] }) {
  const top = Math.max(1, steps[0]?.count || 0);
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].count : null;
        const drop = prev ? 1 - s.count / prev : null;
        return (
          <li key={s.step}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{s.step}</span>
              <span className="tabular-nums">
                <strong>{fmt(s.count)}</strong>
                {drop !== null && prev ? <span className="ml-2 text-xs text-ink-soft">{pct(s.count / prev, 0)} of previous step</span> : null}
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-full bg-paper-soft">
              <div className="h-2.5 rounded-full bg-ink" style={{ width: `${Math.max(1, (s.count / top) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function GroupTable({ rows, keyLabel, renderKey }: { rows: Group[]; keyLabel: string; renderKey?: (g: Group) => React.ReactNode }) {
  return (
    <Table
      columns={[{ label: keyLabel }, { label: "Visits", align: "right" }, { label: "Engaged", align: "right" }, { label: "Avg time", align: "right" }, { label: "New contacts", align: "right" }, { label: "Conv.", align: "right" }]}
      rows={rows.map((g) => [renderKey ? renderKey(g) : g.label || g.key, fmt(g.sessions), pct(g.engagedRate, 0), dur(g.avgSeconds), fmt(g.leads), pct(g.conversionRate)])}
    />
  );
}

/** Minimal markdown for AI summaries: headings, bullets, bold. */
function Markdown({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length} className="ml-5 list-disc space-y-1">{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (bullet) { list.push(bullet[1]); continue; }
    flush();
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) blocks.push(<h3 key={blocks.length} className="mt-4 font-display text-base font-semibold">{inline(h[1])}</h3>);
    else if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed">{blocks}</div>;
}

const btn = "rounded-full border border-line px-4 py-1.5 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50";
const btnDark = "rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-paper transition-opacity hover:opacity-80 disabled:opacity-50";

// ── Main ────────────────────────────────────────────────────────────────
export default function ConsoleAnalytics() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [tab, setTab] = useState<TabKey>("overview");
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nonce, setNonce] = useState(0);

  // Plain database read: safe on every range switch. External APIs are
  // only called from the explicit Refresh buttons.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/console/analytics?range=${range}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Could not load analytics (${res.status}).`);
        return res.json();
      })
      .then((body) => { if (!cancelled) { setData(body); setError(null); } })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load analytics."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [range, nonce]);

  const pickRange = (r: RangeKey) => {
    if (r === range) return;
    setLoading(true);
    setRange(r);
  };
  const reload = () => {
    setLoading(true);
    setNonce((n) => n + 1);
  };

  const report = data?.report;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">Analytics</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Our own tracking of every visit, read and click, tied to your contacts. Your own visits are never counted.
            {report?.trackingSince && <> Tracking since {new Date(report.trackingSince).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-full border border-line p-1">
          {RANGES.map((r) => (
            <button key={r.key} type="button" onClick={() => pickRange(r.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${range === r.key ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${tab === t.key ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-soft hover:text-ink"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
      {!data && loading && <p className="mt-10 text-sm text-ink-soft">Loading…</p>}
      {data && report && (
        <div className={`mt-6 space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {tab === "overview" && <Overview data={data} range={range} onSummary={(summary) => setData({ ...data, summary })} />}
          {tab === "traffic" && <Traffic report={report} />}
          {tab === "pages" && <Pages report={report} />}
          {tab === "journeys" && <Journeys />}
          {tab === "funnel" && <Funnel report={report} />}
          {tab === "search" && <Search data={data} range={range} onExternal={(external) => setData({ ...data, external: { ...data.external, ...external } })} />}
          {tab === "tools" && <Tools data={data} range={range} onExternal={(external) => setData({ ...data, external: { ...data.external, ...external } })} />}
          {tab === "settings" && <SettingsTab data={data} onChange={reload} />}
        </div>
      )}
    </div>
  );
}

// ── Overview ────────────────────────────────────────────────────────────
function Overview({ data, range, onSummary }: { data: Payload; range: RangeKey; onSummary: (s: Summary) => void }) {
  const { report } = data;
  const c = report.kpis.current;
  const p = report.kpis.previous;
  const o = report.outcomes.current;
  const op = report.outcomes.previous;
  return (
    <>
      {!data.me.ipExcluded && data.me.ip && (
        <div className="rounded-2xl border border-line bg-paper-soft p-4 text-sm">
          This browser is already excluded (you are logged in to the console). To also exclude your connection on other devices,
          add your current IP <strong>{data.me.ip}</strong> under Settings.
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        <Kpi label="Visitors" value={fmt(c.visitors)} cur={c.visitors} prev={p.visitors} />
        <Kpi label="Visits (sessions)" value={fmt(c.sessions)} cur={c.sessions} prev={p.sessions} />
        <Kpi label="New visitors" value={fmt(c.newVisitors)} cur={c.newVisitors} prev={p.newVisitors} />
        <Kpi label="Page views" value={fmt(c.pageviews)} cur={c.pageviews} prev={p.pageviews} />
        <Kpi label="Avg engaged time" value={dur(c.avgEngagedSeconds)} cur={c.avgEngagedSeconds} prev={p.avgEngagedSeconds} hint="Visible-tab time only, not idle tabs" />
        <Kpi label="Bounce rate" value={pct(c.bounceRate, 0)} cur={c.bounceRate} prev={p.bounceRate} invert hint="Left within 10 seconds without opening another page" />
        <Kpi label="New contacts from the site" value={fmt(c.leads)} cur={c.leads} prev={p.leads} />
        <Kpi label="Visit to contact rate" value={pct(c.conversionRate)} cur={c.conversionRate} prev={p.conversionRate} />
        <Kpi label="Known contacts who visited" value={fmt(c.knownContacts)} cur={c.knownContacts} prev={p.knownContacts} />
        <Kpi label="Course enrolments" value={fmt(o.enrollments)} cur={o.enrollments} prev={op.enrollments} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="All new contacts (any source)" value={fmt(o.newContacts)} cur={o.newContacts} prev={op.newContacts} />
        <Kpi label="Purchases" value={fmt(o.purchases)} cur={o.purchases} prev={op.purchases} />
        <Kpi label="Revenue (INR)" value={`₹${fmt(o.revenueInr)}`} cur={o.revenueInr} prev={op.revenueInr} />
        <Kpi label="Revenue (USD)" value={`$${fmt(o.revenueUsd)}`} cur={o.revenueUsd} prev={op.revenueUsd} />
      </div>

      <Card title="What stands out">
        <ul className="space-y-3">
          {report.insights.map((i, k) => (
            <li key={k} className="flex gap-3 text-sm">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${i.level === "good" ? "bg-emerald-600" : i.level === "warn" ? "bg-amber-500" : "bg-ink-soft"}`} />
              <span><strong>{i.title}.</strong> <span className="text-ink-soft">{i.detail}</span></span>
            </li>
          ))}
        </ul>
      </Card>

      <AiSummary data={data} range={range} onSummary={onSummary} />

      {report.daily.length > 1 && (
        <Card title="Visits and new contacts per day"><TrafficDailyChart data={report.daily} /></Card>
      )}

      <div className="grid gap-6 2xl:grid-cols-2">
        <Card title="Where visits came from">
          <GroupTable rows={report.channels} keyLabel="Channel" />
        </Card>
        <Card title="Top countries">
          <GroupTable rows={report.countries.slice(0, 10)} keyLabel="Country" renderKey={(g) => (g.key === "(none)" ? "Unknown" : countryName(g.key))} />
        </Card>
      </div>
    </>
  );
}

function AiSummary({ data, range, onSummary }: { data: Payload; range: RangeKey; onSummary: (s: Summary) => void }) {
  const [provider, setProvider] = useState(data.aiProviders[0]?.id || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/console/analytics/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ range, provider }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Summary failed");
      onSummary(body);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Summary failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card
      title="AI summary"
      action={data.aiProviders.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-full border border-line p-0.5">
            {data.aiProviders.map((p) => (
              <button key={p.id} type="button" onClick={() => setProvider(p.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${provider === p.id ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}>{p.label}</button>
            ))}
          </div>
          <button type="button" onClick={run} disabled={busy || !provider} className={btnDark}>{busy ? "Thinking…" : data.summary ? "Summarize again" : "Summarize"}</button>
        </div>
      ) : null}
    >
      {!data.aiProviders.length && <p className="text-sm text-ink-soft">Add an OpenAI, Gemini or Anthropic API key to the server environment to turn this on.</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {data.summary ? (
        <>
          <p className="mb-3 text-xs text-ink-soft">Written {ago(data.summary.createdAt)} by {data.summary.model}. Uses only totals, never contact details. Runs only when you click.</p>
          <Markdown text={data.summary.summary} />
        </>
      ) : data.aiProviders.length ? (
        <p className="text-sm text-ink-soft">Click Summarize for a plain-English briefing of this period: what happened, what worked, where people dropped off and what to do next. Refresh the search engine and GA4 data first if you want those included.</p>
      ) : null}
    </Card>
  );
}

// ── Traffic ─────────────────────────────────────────────────────────────
function Traffic({ report }: { report: Report }) {
  return (
    <>
      <Card title="Channels"><GroupTable rows={report.channels} keyLabel="Channel" /></Card>
      <div className="grid gap-6 2xl:grid-cols-2">
        <Card title="Sources and referrers"><GroupTable rows={report.sources} keyLabel="Source" /></Card>
        <Card title="Campaigns (utm_campaign)"><GroupTable rows={report.campaigns} keyLabel="Campaign" /></Card>
        <Card title="Countries"><GroupTable rows={report.countries} keyLabel="Country" renderKey={(g) => (g.key === "(none)" ? "Unknown" : countryName(g.key))} /></Card>
        <Card title="Cities"><GroupTable rows={report.cities} keyLabel="City" /></Card>
        <Card title="Devices"><GroupTable rows={report.devices} keyLabel="Device" /></Card>
        <Card title="Browsers"><GroupTable rows={report.browsers} keyLabel="Browser" /></Card>
      </div>
      <Card title="Visits by hour (India time)"><HourlyChart data={report.hourly} /></Card>
    </>
  );
}

// ── Pages ───────────────────────────────────────────────────────────────
function Pages({ report }: { report: Report }) {
  return (
    <>
      <Card title="Landing pages (where visits start)">
        <GroupTable rows={report.landingPages} keyLabel="Page" />
      </Card>
      <Card title="All pages: how much people actually read">
        <p className="mb-3 text-xs text-ink-soft">Read time counts only while the tab is visible. Read-through is the share of views that scrolled 75% or more. Exit rate is how often this was the last page of a visit.</p>
        <Table
          columns={[{ label: "Page" }, { label: "Views", align: "right" }, { label: "Visitors", align: "right" }, { label: "Avg read", align: "right" }, { label: "Avg scroll", align: "right" }, { label: "Read-through", align: "right" }, { label: "Exit rate", align: "right" }, { label: "New contacts", align: "right" }]}
          rows={report.pages.map((p) => [p.path, fmt(p.views), fmt(p.visitors), dur(p.avgReadSeconds), `${p.avgScroll}%`, pct(p.readThroughRate, 0), pct(p.exitRate, 0), fmt(p.leads)])}
        />
      </Card>
      <Card title="What people click">
        <Table
          columns={[{ label: "Type" }, { label: "Label" }, { label: "Goes to" }, { label: "On page" }, { label: "Clicks", align: "right" }, { label: "Visits", align: "right" }]}
          rows={report.clicks.map((c) => [c.type.replace("_", " "), c.label || "-", c.target || "-", c.onPath || "-", fmt(c.clicks), fmt(c.sessions)])}
        />
      </Card>
    </>
  );
}

// ── Journeys ────────────────────────────────────────────────────────────
function Journeys() {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "contacts" | "leads">("all");
  useEffect(() => {
    fetch("/api/console/analytics/sessions?limit=150").then((r) => r.json()).then((b) => setRows(b.sessions || [])).catch(() => setRows([]));
  }, []);
  if (!rows) return <p className="text-sm text-ink-soft">Loading recent visits…</p>;
  const shown = rows.filter((r) => (filter === "all" ? true : filter === "contacts" ? !!r.contactId : r.leadType === "new"));
  return (
    <Card
      title="Recent visits"
      action={
        <div className="flex gap-1 rounded-full border border-line p-0.5">
          {(["all", "contacts", "leads"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 text-xs font-medium ${filter === f ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}>
              {f === "all" ? "All" : f === "contacts" ? "Known contacts" : "Became a contact"}
            </button>
          ))}
        </div>
      }
    >
      <p className="mb-3 text-xs text-ink-soft">Click a visit to see every page in order, how long they read, how far they scrolled, and what they clicked.</p>
      {!shown.length && <p className="py-6 text-center text-sm text-ink-soft">No visits yet.</p>}
      <ul className="divide-y divide-line">
        {shown.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full flex-wrap items-start justify-between gap-2 py-3 text-left text-sm">
              <span className="min-w-0">
                <span className="font-medium">
                  {s.contactId ? (s.contactName || s.contactEmail) : s.isNewVisitor ? "New visitor" : "Returning visitor"}
                </span>
                {s.leadType === "new" && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">became a contact</span>}
                <span className="block text-xs text-ink-soft">
                  {s.channelLabel}{s.source ? ` · ${s.source}` : ""}{s.campaign ? ` · ${s.campaign}` : ""} · {s.city ? `${s.city}, ` : ""}{s.country ? countryName(s.country) : "Unknown"} · {s.device}, {s.browser}
                </span>
                <span className="block text-xs text-ink-soft">Landed on {s.landingPath} · left from {s.exitPath}</span>
              </span>
              <span className="shrink-0 text-right text-xs text-ink-soft">
                {istTime(s.startedAt)}<br />{s.pageviews} page{s.pageviews === 1 ? "" : "s"} · {dur(s.engagedSeconds)}
              </span>
            </button>
            {open === s.id && <SessionTimeline id={s.id} contactId={s.contactId} />}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SessionTimeline({ id, contactId }: { id: string; contactId: number | null }) {
  const [d, setD] = useState<SessionDetail | null>(null);
  useEffect(() => {
    fetch(`/api/console/analytics/sessions/${id}`).then((r) => r.json()).then(setD).catch(() => setD({ pageviews: [], events: [] }));
  }, [id]);
  if (!d) return <p className="pb-3 text-xs text-ink-soft">Loading…</p>;
  const items = [
    ...d.pageviews.map((p) => ({ at: p.at, node: <><strong>{p.path}</strong><span className="text-ink-soft"> · read {dur(p.seconds)} · scrolled {p.scroll}%{p.title ? ` · ${p.title}` : ""}</span></> })),
    ...d.events.map((e) => ({ at: e.at, node: <span className="text-ink-soft">{e.type === "identify" ? (e.label === "new" ? "Became a contact here" : "Recognised as a contact") : `${e.type.replace("_", " ")}: ${e.label || ""}${e.target ? ` → ${e.target}` : ""}`}</span> })),
  ].sort((a, z) => a.at.localeCompare(z.at));
  return (
    <div className="mb-3 rounded-xl bg-paper-soft p-3">
      <ol className="space-y-1.5 text-xs">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-16 shrink-0 tabular-nums text-ink-soft">{new Date(it.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}</span>
            <span className="min-w-0 break-words">{it.node}</span>
          </li>
        ))}
      </ol>
      {contactId && <Link href={`/console/contacts/c-${contactId}`} className="mt-3 inline-block text-xs font-medium underline">Open contact and full journey</Link>}
    </div>
  );
}

// ── Funnel ──────────────────────────────────────────────────────────────
function Funnel({ report }: { report: Report }) {
  return (
    <div className="grid gap-6 2xl:grid-cols-2">
      <Card title="On the website">
        <p className="mb-4 text-xs text-ink-soft">Every visit in this period, step by step. The biggest drop is where to work first.</p>
        <Bars steps={report.siteFunnel} />
      </Card>
      <Card title="After they become a contact">
        <p className="mb-4 text-xs text-ink-soft">Contacts created in this period, followed through email, course and payment (at any time since).</p>
        <Bars steps={report.contactFunnel} />
      </Card>
    </div>
  );
}

// ── External sources ────────────────────────────────────────────────────
function useRefresh(range: RangeKey, onExternal: (e: Record<string, Ext>) => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = async (source: string) => {
    setBusy(source);
    try {
      const res = await fetch("/api/console/analytics/refresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source, range }) });
      const body = await res.json();
      if (body.results) onExternal(body.results);
    } finally {
      setBusy(null);
    }
  };
  return { busy, refresh };
}

function SourceStatus({ ext }: { ext: Ext | undefined }) {
  if (!ext) return null;
  return (
    <div className="mb-3 text-xs">
      {ext.fetchedAt && <p className="text-ink-soft">Saved copy from {istTime(ext.fetchedAt)}{ext.stale ? " (the latest refresh failed, showing the previous copy)" : ""}.</p>}
      {ext.error && <p className="mt-1 text-red-600">{ext.error}</p>}
      {ext.note && <p className="mt-1 text-ink-soft">{ext.note}</p>}
    </div>
  );
}

type SearchRow = { query?: string; page?: string; country?: string; device?: string; clicks: number; impressions: number; ctr?: number; position?: number };
const arr = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);

function SearchTables({ ext, withCtr }: { ext: Ext; withCtr?: boolean }) {
  const queries = arr<SearchRow>(ext.queries);
  const pages = arr<SearchRow>(ext.pages);
  const opp = (r: SearchRow) => r.impressions >= 50 && (r.ctr ?? r.clicks / Math.max(1, r.impressions)) < 0.02 && (r.position ?? 0) <= 20;
  const cols = [{ label: "Query" }, { label: "Clicks", align: "right" as const }, { label: "Impr.", align: "right" as const }, { label: "CTR", align: "right" as const }, { label: "Position", align: "right" as const }];
  return (
    <>
      {withCtr && queries.some(opp) && (
        <div className="mb-4 rounded-xl bg-paper-soft p-3 text-sm">
          <strong>Opportunities:</strong> these queries show you often but rarely get clicked. A sharper title and meta description could lift clicks without ranking higher.
          <ul className="ml-5 mt-1 list-disc text-xs">{queries.filter(opp).slice(0, 6).map((q) => <li key={q.query}>{q.query} ({fmt(q.impressions)} impressions, position {q.position})</li>)}</ul>
        </div>
      )}
      <div className="grid gap-6 2xl:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-medium">Top queries</h3>
          <Table columns={cols} rows={queries.slice(0, 25).map((q) => [q.query, fmt(q.clicks), fmt(q.impressions), pct(q.ctr ?? q.clicks / Math.max(1, q.impressions)), q.position ?? "-"])} />
        </div>
        {!!pages.length && (
          <div>
            <h3 className="mb-2 text-sm font-medium">Top pages</h3>
            <Table columns={[{ label: "Page" }, ...cols.slice(1)]} rows={pages.slice(0, 25).map((q) => [String(q.page).replace(/^https?:\/\/[^/]+/, "") || "/", fmt(q.clicks), fmt(q.impressions), pct(q.ctr ?? q.clicks / Math.max(1, q.impressions)), q.position ?? "-"])} />
          </div>
        )}
      </div>
    </>
  );
}

function Search({ data, range, onExternal }: { data: Payload; range: RangeKey; onExternal: (e: Record<string, Ext>) => void }) {
  const { busy, refresh } = useRefresh(range, onExternal);
  const gsc = data.external.search_console;
  const bing = data.external.bing;
  const yandex = data.external.yandex;
  const totals = (e: Ext | undefined) => e && !(!e.fetchedAt && e.error) ? (
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      <Kpi label="Clicks" value={fmt(Number(e.clicks))} />
      <Kpi label="Impressions" value={fmt(Number(e.impressions))} />
      {e.ctr !== undefined && <Kpi label="Avg CTR" value={pct(Number(e.ctr))} />}
      {e.position !== undefined && <Kpi label="Avg position" value={Number(e.position).toFixed(1)} />}
    </div>
  ) : null;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper-soft p-4 text-sm">
        <span>Search data is fetched only when you click Refresh, once per date range, to stay within each platform&apos;s limits.</span>
        <button type="button" disabled={!!busy} onClick={() => refresh("all")} className={btnDark}>{busy === "all" ? "Refreshing…" : "Refresh all (Google, Bing, Yandex, GA4)"}</button>
      </div>
      <Card title="Google Search Console" action={<button type="button" className={btn} disabled={!!busy} onClick={() => refresh("search_console")}>{busy === "search_console" ? "Refreshing…" : "Refresh"}</button>}>
        <SourceStatus ext={gsc} />
        {totals(gsc)}
        {gsc && arr(gsc.daily).length > 1 && <SearchDailyChart data={arr(gsc.daily)} />}
        {gsc?.fetchedAt && <SearchTables ext={gsc} withCtr />}
        {gsc?.fetchedAt && arr<SearchRow>(gsc.countries).length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2 text-sm font-medium">Search clicks by country</h3>
            <Table columns={[{ label: "Country" }, { label: "Clicks", align: "right" }, { label: "Impr.", align: "right" }]}
              rows={arr<SearchRow>(gsc.countries).map((c) => [countryName(String(c.country).toUpperCase().slice(0, 2)) || c.country, fmt(c.clicks), fmt(c.impressions)])} />
          </div>
        )}
      </Card>
      <Card title="Bing Webmaster" action={<button type="button" className={btn} disabled={!!busy} onClick={() => refresh("bing")}>{busy === "bing" ? "Refreshing…" : "Refresh"}</button>}>
        <SourceStatus ext={bing} />
        {totals(bing)}
        {bing && arr(bing.daily).length > 1 && <SearchDailyChart data={arr(bing.daily)} />}
        {bing?.fetchedAt && <SearchTables ext={bing} />}
      </Card>
      <Card title="Yandex Webmaster" action={<button type="button" className={btn} disabled={!!busy} onClick={() => refresh("yandex")}>{busy === "yandex" ? "Refreshing…" : "Refresh"}</button>}>
        <SourceStatus ext={yandex} />
        {totals(yandex)}
        {yandex?.fetchedAt && (
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {yandex.sqi !== null && yandex.sqi !== undefined && <Kpi label="Site quality index (SQI)" value={fmt(Number(yandex.sqi))} />}
            {yandex.searchablePages !== null && yandex.searchablePages !== undefined && <Kpi label="Pages in search" value={fmt(Number(yandex.searchablePages))} />}
            {yandex.excludedPages !== null && yandex.excludedPages !== undefined && <Kpi label="Excluded pages" value={fmt(Number(yandex.excludedPages))} />}
          </div>
        )}
        {yandex && arr(yandex.daily).length > 1 && <SearchDailyChart data={arr(yandex.daily)} />}
        {yandex?.fetchedAt && <SearchTables ext={yandex} />}
      </Card>
    </>
  );
}

function Tools({ data, range, onExternal }: { data: Payload; range: RangeKey; onExternal: (e: Record<string, Ext>) => void }) {
  const { busy, refresh } = useRefresh(range, onExternal);
  const ga = data.external.ga4;
  const cl = data.external.clarity;
  const fp = data.report.kpis.current;
  const gaOk = !!ga?.fetchedAt;
  const clMetrics = (cl?.metrics || {}) as Record<string, Record<string, string | number | null>>;
  const metricVal = (name: string, field: string) => {
    const v = clMetrics[name]?.[field];
    return v === null || v === undefined ? "-" : String(v);
  };
  return (
    <>
      <Card title="Google Analytics 4 (cross-check)" action={<button type="button" className={btn} disabled={!!busy} onClick={() => refresh("ga4")}>{busy === "ga4" ? "Refreshing…" : "Refresh"}</button>}>
        <SourceStatus ext={ga} />
        {gaOk && (
          <>
            <p className="mb-3 text-xs text-ink-soft">GA4 usually shows fewer visits than our own tracking because ad blockers and privacy browsers stop it. A big gap the other way means bots are reaching GA4.</p>
            <Table
              columns={[{ label: "Metric" }, { label: "Our tracking", align: "right" }, { label: "GA4", align: "right" }]}
              rows={[
                ["Visits (sessions)", fmt(fp.sessions), fmt(Number(ga.sessions))],
                ["Visitors (users)", fmt(fp.visitors), fmt(Number(ga.users))],
                ["Page views", fmt(fp.pageviews), fmt(Number(ga.pageViews))],
                ["Bounce rate", pct(fp.bounceRate, 0), pct(Number(ga.bounceRate), 0)],
                ["Key events / new contacts", fmt(fp.leads), fmt(Number(ga.keyEvents))],
              ]}
            />
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div><h3 className="mb-2 text-sm font-medium">GA4 channels</h3>
                <Table columns={[{ label: "Channel" }, { label: "Sessions", align: "right" }, { label: "Key events", align: "right" }]} rows={arr<{ channel: string; sessions: number; keyEvents: number }>(ga.channels).map((r) => [r.channel, fmt(r.sessions), fmt(r.keyEvents)])} /></div>
              <div><h3 className="mb-2 text-sm font-medium">GA4 countries</h3>
                <Table columns={[{ label: "Country" }, { label: "Sessions", align: "right" }]} rows={arr<{ country: string; sessions: number }>(ga.countries).map((r) => [r.country, fmt(r.sessions)])} /></div>
              <div><h3 className="mb-2 text-sm font-medium">GA4 landing pages</h3>
                <Table columns={[{ label: "Page" }, { label: "Sessions", align: "right" }, { label: "Engaged", align: "right" }]} rows={arr<{ page: string; sessions: number; engagementRate: number }>(ga.landingPages).map((r) => [r.page, fmt(r.sessions), pct(r.engagementRate, 0)])} /></div>
              <div><h3 className="mb-2 text-sm font-medium">GA4 source / medium</h3>
                <Table columns={[{ label: "Source" }, { label: "Sessions", align: "right" }]} rows={arr<{ source: string; sessions: number }>(ga.sourceMedium).map((r) => [r.source, fmt(r.sessions)])} /></div>
            </div>
          </>
        )}
      </Card>

      <Card title="Microsoft Clarity" action={<button type="button" className={btn} disabled={!!busy} onClick={() => refresh("clarity")}>{busy === "clarity" ? "Refreshing…" : "Refresh (uses 2 of 10 daily calls)"}</button>}>
        <SourceStatus ext={cl} />
        {!data.settings.clarityProjectId && <p className="mb-3 text-sm text-ink-soft">Add your Clarity project id under Settings to start recordings and heatmaps on the site.</p>}
        {cl?.fetchedAt && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Sessions" value={metricVal("Traffic", "totalSessionCount")} />
              <Kpi label="Bot sessions" value={metricVal("Traffic", "totalBotSessionCount")} />
              <Kpi label="Avg scroll depth" value={`${metricVal("ScrollDepth", "averageScrollDepth")}%`} />
              <Kpi label="Active time (s)" value={metricVal("EngagementTime", "activeTime")} />
              <Kpi label="Rage clicks (% sessions)" value={`${metricVal("RageClickCount", "sessionsWithMetricPercentage")}%`} hint="Repeated angry clicking: something looks clickable but isn't working" />
              <Kpi label="Dead clicks (% sessions)" value={`${metricVal("DeadClickCount", "sessionsWithMetricPercentage")}%`} hint="Clicks that did nothing" />
              <Kpi label="Quick backs (% sessions)" value={`${metricVal("QuickbackClick", "sessionsWithMetricPercentage")}%`} hint="Went to a page and came straight back" />
              <Kpi label="JS errors (% sessions)" value={`${metricVal("ScriptErrorCount", "sessionsWithMetricPercentage")}%`} />
            </div>
            {arr(cl.pages).length > 0 && (
              <div className="mt-6">
                <h3 className="mb-2 text-sm font-medium">Pages with frustration signals</h3>
                <Table
                  columns={[{ label: "URL" }, { label: "Sessions", align: "right" }, { label: "Rage", align: "right" }, { label: "Dead", align: "right" }, { label: "Quick back", align: "right" }]}
                  rows={arr<Record<string, string | number>>(cl.pages).map((r) => [String(r.url).replace(/^https?:\/\/[^/]+/, "") || "/", fmt(Number(r.Traffic || 0)), fmt(Number(r.RageClickCount || 0)), fmt(Number(r.DeadClickCount || 0)), fmt(Number(r.QuickbackClick || 0))])}
                />
              </div>
            )}
            {data.settings.clarityProjectId && (
              <a href={`https://clarity.microsoft.com/projects/view/${data.settings.clarityProjectId}/dashboard`} target="_blank" rel="noreferrer" className="mt-4 inline-block text-xs font-medium underline">Open recordings and heatmaps in Clarity</a>
            )}
          </>
        )}
      </Card>
    </>
  );
}

// ── Settings ────────────────────────────────────────────────────────────
function SettingsTab({ data, onChange }: { data: Payload; onChange: () => void }) {
  const [exclusions, setExclusions] = useState<{ id: number; cidr: string; label: string | null }[]>([]);
  const [cidr, setCidr] = useState("");
  const [label, setLabel] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/console/analytics/exclusions").then((r) => r.json()).then((b) => setExclusions(b.exclusions || [])).catch(() => {});
  }, []);
  async function addExclusion(value: string, lbl: string) {
    setMsg(null);
    const res = await fetch("/api/console/analytics/exclusions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cidr: value, label: lbl }) });
    const body = await res.json();
    if (!res.ok) return setMsg(body.error);
    setExclusions(body.exclusions);
    setCidr("");
    setLabel("");
    onChange();
  }
  async function removeExclusion(id: number) {
    const res = await fetch(`/api/console/analytics/exclusions?id=${id}`, { method: "DELETE" });
    const body = await res.json();
    if (res.ok) setExclusions(body.exclusions);
    onChange();
  }
  const s = data.settings;
  return (
    <>
      <Card title="Exclude your own traffic">
        <p className="text-sm text-ink-soft">
          Any browser that has logged in to this console is excluded automatically, for a year, from our tracking and from GA4, Meta and Clarity.
          Add IP addresses here to exclude a whole connection (home, office, phone hotspot) on every device. Most home connections change IP from time to time, so check back if your visits show up again.
        </p>
        {data.me.ip && (
          <p className="mt-3 text-sm">
            Your current IP: <strong>{data.me.ip}</strong> {data.me.ipExcluded ? <span className="text-emerald-700">(excluded)</span> : (
              <button type="button" className={`${btn} ml-2`} onClick={() => addExclusion(data.me.ip!, "My connection")}>Exclude this IP</button>
            )}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <input value={cidr} onChange={(e) => setCidr(e.target.value)} placeholder="IP or range, e.g. 203.0.113.0/24" className="min-w-0 flex-1 rounded-full border border-line bg-paper px-4 py-2 text-sm" />
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (optional)" className="min-w-0 flex-1 rounded-full border border-line bg-paper px-4 py-2 text-sm" />
          <button type="button" className={btnDark} onClick={() => addExclusion(cidr, label)} disabled={!cidr.trim()}>Add</button>
        </div>
        {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
        <ul className="mt-4 divide-y divide-line text-sm">
          {exclusions.map((x) => (
            <li key={x.id} className="flex items-center justify-between py-2">
              <span><strong>{x.cidr}</strong>{x.label ? <span className="text-ink-soft"> · {x.label}</span> : null}</span>
              <button type="button" className={btn} onClick={() => removeExclusion(x.id)}>Remove</button>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Connections">
        <ul className="mb-5 grid gap-2 text-sm sm:grid-cols-2">
          <Status ok={s.googleServiceAccount} label="Google service account (GA4 + Search Console)" />
          <Status ok={s.bingApiKey} label="Bing Webmaster API key" />
          <Status ok={!!s.clarityProjectId} label="Clarity tracking on the site" />
          <Status ok={s.clarityApiToken} label="Clarity data export token" />
          <Status ok={s.yandexOauthToken} label="Yandex Webmaster token" />
          <Status ok={Object.values(s.ai).some(Boolean)} label={`AI summary (${Object.entries(s.ai).filter(([, v]) => v).map(([k]) => k).join(", ") || "no key"})`} />
        </ul>
        <div className="space-y-4">
          <SettingField k="clarityProjectId" label="Clarity project id" help="From Clarity: Settings, Overview. Turns on Clarity recordings and heatmaps for real visitors only." current={s.clarityProjectId} onSaved={onChange} />
          <SettingField k="clarityApiToken" label="Clarity data export API token" secret help="From Clarity: Settings, Data Export, Generate new API token." current={s.clarityApiToken ? "configured" : ""} onSaved={onChange} />
          <SettingField k="yandexOauthToken" label="Yandex OAuth token" secret help="An OAuth token with Yandex Webmaster access (webmaster:verify and webmaster:hostinfo)." current={s.yandexOauthToken ? "configured" : ""} onSaved={onChange} />
          <SettingField k="yandexHostId" label="Yandex host id (optional)" help="Found automatically. Only set it if you have several hosts, e.g. https:example.com:443" current={s.yandexHostId} onSaved={onChange} />
          <SettingField k="yandexRelayUrl" label="Yandex relay URL (optional)" help="Only needed if this server cannot reach api.webmaster.yandex.net. Requests go to this base URL instead." current={s.yandexRelayUrl} onSaved={onChange} />
        </div>
      </Card>
    </>
  );
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-600" : "bg-line"}`} />
      <span className={ok ? "" : "text-ink-soft"}>{label}</span>
    </li>
  );
}

function SettingField({ k, label, help, current, secret, onSaved }: { k: string; label: string; help: string; current: string; secret?: boolean; onSaved: () => void }) {
  const [value, setValue] = useState(secret ? "" : current);
  const [state, setState] = useState<string | null>(null);
  async function save(v: string) {
    setState("Saving…");
    const res = await fetch("/api/console/analytics/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: k, value: v }) });
    const body = await res.json();
    setState(res.ok ? "Saved" : body.error || "Failed");
    if (res.ok) {
      if (secret) setValue("");
      onSaved();
    }
  }
  return (
    <div>
      <label className="text-sm font-medium">{label}{secret && current && <span className="ml-2 text-xs font-normal text-emerald-700">configured</span>}</label>
      <p className="text-xs text-ink-soft">{help}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <input type={secret ? "password" : "text"} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off"
          placeholder={secret && current ? "Enter a new value to replace" : ""} className="min-w-0 flex-1 rounded-full border border-line bg-paper px-4 py-2 text-sm" />
        <button type="button" className={btnDark} onClick={() => save(value)} disabled={!value.trim()}>Save</button>
        {current && <button type="button" className={btn} onClick={() => save("")}>Clear</button>}
      </div>
      {state && <p className="mt-1 text-xs text-ink-soft">{state}</p>}
    </div>
  );
}
