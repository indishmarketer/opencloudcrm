"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import BrandDatePicker from "@/components/BrandDatePicker";
import { customRange, parseCustomRange, rangeLabel, type PresetRange, type RangeKey } from "@/lib/analyticsClassify";
import { ANALYTICS_VIEW_COOKIE, type AnalyticsTab } from "@/lib/analyticsView";
import { countryName } from "@/lib/countries";
import { BLUE, Donut, HourlyBars, SERIES, Sparkline, TrendArea } from "@/components/ConsoleAnalyticsCharts";

// ── Types (mirror src/lib/analyticsReports.ts) ──────────────────────────
const RANGES: { key: PresetRange; label: string }[] = [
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
type Section = { section: string; views: number; visitors: number; pages: number; avgReadSeconds: number; leads: number };
type SignupSource = { source: string; label: string; contacts: number; topDetail: string | null };
type Daily = { day: string; sessions: number; visitors: number; leads: number; pageviews: number };
type Report = {
  range: RangeKey;
  bounds: { startDate: string; endDate: string };
  trackingSince: string | null;
  includeInternal: boolean;
  testVisits: number;
  botVisits: number;
  kpis: { current: Kpis; previous: Kpis };
  outcomes: { current: Outcomes; previous: Outcomes };
  channels: Group[]; sources: Group[]; campaigns: Group[]; countries: Group[]; cities: Group[];
  landingPages: Group[]; pages: PageRow[]; clicks: ClickRow[]; devices: Group[]; browsers: Group[];
  daily: Daily[];
  hourly: { hour: number; sessions: number }[];
  contactFunnel: Step[]; siteFunnel: Step[];
  sections: Section[]; signupSources: SignupSource[];
  apps: Group[]; foundVia: (Group & { label: string })[]; foundViaOther: { text: string; count: number }[]; unknownPages: Group[];
  insights: Insight[];
};
type Ext = Record<string, unknown> & { error?: string; fetchedAt?: string; stale?: boolean; note?: string };
type Settings = {
  yandexOauthToken: boolean; yandexHostId: string; yandexRelayUrl: string;
  bingApiKey: boolean; googleServiceAccount: boolean; ai: Record<string, boolean>;
};
type Summary = { id: number; provider: string; model: string; summary: string | null; status: string; error: string | null; createdAt: string } | null;
type AiModel = { provider: string; model: string; label: string };
type Payload = {
  range: RangeKey; report: Report; external: Record<string, Ext>; settings: Settings; summary: Summary;
  aiModels: AiModel[]; me: { ip: string | null; ipExcluded: boolean };
};
type SessionRow = {
  id: string; startedAt: string; channelLabel: string; source: string | null; campaign: string | null; landingPath: string | null; exitPath: string | null;
  country: string | null; city: string | null; device: string | null; browser: string | null; pageviews: number; engagedSeconds: number; maxScroll: number;
  leadType: string | null; isNewVisitor: boolean; isTest: boolean; contactId: number | null; contactEmail: string | null; contactName: string | null;
  app: string | null; foundVia: string | null; landingQuery: string | null;
};
type SessionDetail = {
  pageviews: { id: string; path: string; title: string | null; at: string; seconds: number; scroll: number }[];
  events: { at: string; type: string; path: string | null; target: string | null; label: string | null }[];
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "traffic", label: "Traffic" },
  { key: "content", label: "Content" },
  { key: "conversions", label: "Conversions" },
  { key: "visitors", label: "Visitors" },
  { key: "search", label: "Search engines" },
  { key: "ga4", label: "GA4 check" },
  { key: "settings", label: "Settings" },
] as const;
type TabKey = AnalyticsTab;

// ── Formatting ──────────────────────────────────────────────────────────
const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-IN");
const pct = (r: number | null | undefined, digits = 0) => `${((r ?? 0) * 100).toFixed(digits)}%`;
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
  if (!prev) return null;
  const d = Math.round(((cur - prev) / prev) * 100);
  const good = d === 0 ? null : invert ? d < 0 : d > 0;
  return { d, good };
}
/** Search engines report full URLs. The www site shows as a bare path; any
 * other host keeps its host so two versions of a path don't look duplicated. */
function shortUrl(u: string) {
  const m = u.match(/^https?:\/\/([^/]+)(.*)$/);
  if (!m) return u || "/";
  return m[1].startsWith("www.") ? m[2] || "/" : `${m[1]}${m[2] || "/"}`;
}
const arr = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const countryLabel = (code: string) => (code === "(none)" ? "Unknown" : countryName(code) || code);

/** Never let an HTML error page (proxy timeout) surface as a JSON parse error. */
async function readJson<T>(res: Response): Promise<T & { error?: string }> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { error: `The server took too long or returned an error (${res.status}). Please try again.` } as T & { error?: string };
  }
}

// ── Building blocks ─────────────────────────────────────────────────────
function Card({ title, subtitle, children, action, className = "" }: { title?: string; subtitle?: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-paper p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="font-display text-base font-semibold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-soft">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function DeltaPill({ cur, prev, invert }: { cur: number; prev: number; invert?: boolean }) {
  const d = delta(cur, prev, invert);
  if (!d) return null;
  const tone = d.good === null ? "bg-paper-soft text-ink-soft" : d.good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700";
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {d.d > 0 ? "▲" : d.d < 0 ? "▼" : ""} {Math.abs(d.d)}%
    </span>
  );
}

function StatCard({ label, value, cur, prev, invert, spark, hint }: { label: string; value: string; cur?: number; prev?: number; invert?: boolean; spark?: number[]; hint?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-paper p-4" title={hint}>
      <p className="truncate text-xs font-medium text-ink-soft">{label}</p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {cur !== undefined && prev !== undefined && <DeltaPill cur={cur} prev={prev} invert={invert} />}
      </div>
      {spark && spark.length > 1 ? <div className="mt-2"><Sparkline values={spark} /></div> : null}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange, size = "sm" }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; size?: "sm" | "xs" }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-paper p-1">
      {options.map((o) => (
        <button key={o.key} type="button" onClick={() => onChange(o.key)}
          className={`rounded-full ${size === "xs" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-xs"} font-medium transition-colors ${value === o.key ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

type BarItem = { key: string; label: React.ReactNode; value: number; display?: string; meta?: string; title?: string };

/** Ranked list with proportional bars: readable at any width, no
 * horizontal scrolling. Shows the top rows; "Show all" opens a searchable,
 * paginated view so long lists (pages, sources) stay usable as they grow. */
function BarList({ items, valueLabel, limit = 6, empty = "No data for this period yet.", color = BLUE, title }: { items: BarItem[]; valueLabel: string; limit?: number; empty?: string; color?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return <p className="py-8 text-center text-sm text-ink-soft">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <>
      <div className="mb-1.5 flex justify-end text-[11px] font-medium uppercase tracking-wide text-ink-soft">{valueLabel}</div>
      <BarRows items={items.slice(0, limit)} max={max} color={color} />
      {items.length > limit && (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline">
          Show all {items.length}
        </button>
      )}
      {open && (
        <Modal title={title || valueLabel} onClose={() => setOpen(false)}>
          <PagedBarList items={items} max={max} color={color} valueLabel={valueLabel} />
        </Modal>
      )}
    </>
  );
}

function BarRows({ items, max, color }: { items: BarItem[]; max: number; color: string }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.key} className="relative" title={i.title}>
          <div className="absolute inset-y-0 left-0 rounded-md" style={{ width: `${Math.max(2, (i.value / max) * 100)}%`, background: color, opacity: 0.13 }} />
          <div className="relative flex items-center justify-between gap-3 px-2.5 py-1.5 text-sm">
            <span className="min-w-0 truncate">
              {i.label}
              {i.meta && <span className="ml-2 text-xs text-ink-soft">{i.meta}</span>}
            </span>
            <span className="shrink-0 font-medium tabular-nums">{i.display ?? fmt(i.value)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function PagedBarList({ items, max, color, valueLabel }: { items: BarItem[]; max: number; color: string; valueLabel: string }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const filtered = items.filter((i) => !q || `${i.key} ${i.meta || ""}`.toLowerCase().includes(q.toLowerCase()));
  const per = 15;
  const pages = Math.max(1, Math.ceil(filtered.length / per));
  const p = Math.min(page, pages - 1);
  return (
    <div>
      <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search…" className="mb-3 w-full rounded-full border border-line bg-paper px-4 py-2 text-sm" />
      <div className="mb-1.5 flex justify-end text-[11px] font-medium uppercase tracking-wide text-ink-soft">{valueLabel}</div>
      <BarRows items={filtered.slice(p * per, p * per + per)} max={max} color={color} />
      <Pager page={p} pages={pages} total={filtered.length} onPage={setPage} />
    </div>
  );
}

function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-xs text-ink-soft">
      <span>{fmt(total)} rows · page {page + 1} of {pages}</span>
      <div className="flex gap-1.5">
        <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)} className="rounded-full border border-line px-3 py-1 hover:border-ink disabled:opacity-40">Previous</button>
        <button type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} className="rounded-full border border-line px-3 py-1 hover:border-ink disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-paper p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full border border-line px-3 py-1 text-xs hover:border-ink">Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

type Col<T> = { key: string; label: string; render: (r: T) => React.ReactNode; sort?: (r: T) => number | string; align?: "right"; hideOnMobile?: boolean; width?: string };

/** Fixed-layout table that fits its card (long text truncates, secondary
 * columns hide on phones), with search, column sorting and pagination. */
function DataTable<T>({ rows, cols, searchKey, initialSort, per = 10, empty = "No data for this period yet." }: { rows: T[]; cols: Col<T>[]; searchKey?: (r: T) => string; initialSort?: string; per?: number; empty?: string }) {
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState(initialSort || "");
  const [desc, setDesc] = useState(true);
  const [page, setPage] = useState(0);
  const sorted = useMemo(() => {
    const filtered = rows.filter((r) => !q || !searchKey || searchKey(r).toLowerCase().includes(q.toLowerCase()));
    const col = cols.find((c) => c.key === sortKey);
    if (!col?.sort) return filtered;
    const s = col.sort;
    return [...filtered].sort((a, b) => {
      const x = s(a), y = s(b);
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return desc ? -c : c;
    });
  }, [rows, q, searchKey, cols, sortKey, desc]);
  if (!rows.length) return <p className="py-8 text-center text-sm text-ink-soft">{empty}</p>;
  const pages = Math.max(1, Math.ceil(sorted.length / per));
  const p = Math.min(page, pages - 1);
  return (
    <div>
      {searchKey && rows.length > per && (
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search…" className="mb-3 w-full rounded-full border border-line bg-paper px-4 py-2 text-sm sm:max-w-xs" />
      )}
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-ink-soft">
            {cols.map((c) => (
              <th key={c.key} style={c.width ? { width: c.width } : undefined}
                className={`px-2 pb-2 font-medium ${c.align === "right" ? "text-right" : ""} ${c.hideOnMobile ? "hidden sm:table-cell" : ""}`}>
                {c.sort ? (
                  <button type="button" onClick={() => { if (sortKey === c.key) setDesc(!desc); else { setSortKey(c.key); setDesc(true); } }} className="uppercase hover:text-ink">
                    {c.label}{sortKey === c.key ? (desc ? " ↓" : " ↑") : ""}
                  </button>
                ) : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(p * per, p * per + per).map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0 hover:bg-paper-soft/60">
              {cols.map((c) => (
                <td key={c.key} className={`px-2 py-2.5 align-middle ${c.align === "right" ? "text-right tabular-nums" : "truncate"} ${c.hideOnMobile ? "hidden sm:table-cell" : ""}`}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Pager page={p} pages={pages} total={sorted.length} onPage={setPage} />
    </div>
  );
}

function ScrollBar({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-12 rounded-full bg-paper-soft md:inline-block">
        <span className="block h-1.5 rounded-full" style={{ width: `${Math.min(100, value)}%`, background: BLUE }} />
      </span>
      {value}%
    </span>
  );
}

function Funnel({ steps }: { steps: Step[] }) {
  const top = Math.max(1, steps[0]?.count || 0);
  // Ordinal blue ramp, darkest first (each step stays at least 2:1 on paper).
  const ramp = ["#0d366b", "#184f95", "#256abf", "#2a78d6", "#3987e5", "#5598e7", "#6da7ec"];
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].count : null;
        return (
          <li key={s.step}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{s.step}</span>
              <span className="shrink-0 tabular-nums">
                <strong>{fmt(s.count)}</strong>
                {prev ? <span className="ml-2 text-xs text-ink-soft">{pct(s.count / prev)} kept</span> : null}
              </span>
            </div>
            <div className="h-3 rounded-full bg-paper-soft">
              <div className="h-3 rounded-full" style={{ width: `${Math.max(1, (s.count / top) * 100)}%`, background: ramp[Math.min(i, ramp.length - 1)] }} />
            </div>
          </li>
        );
      })}
    </ol>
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
    if (h) blocks.push(<h3 key={blocks.length} className="mt-4 font-display text-sm font-semibold first:mt-0">{inline(h[1])}</h3>);
    else if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed">{blocks}</div>;
}

const btn = "rounded-full border border-line px-4 py-1.5 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50";
const btnDark = "rounded-full bg-ink px-4 py-2 text-xs font-medium text-paper transition-opacity hover:opacity-80 disabled:opacity-50";

const groupItems = (rows: Group[], label?: (g: Group) => string): BarItem[] =>
  rows.map((g) => ({
    key: g.key,
    label: label ? label(g) : g.label || g.key,
    value: g.sessions,
    meta: g.leads ? `${g.leads} contact${g.leads === 1 ? "" : "s"}` : undefined,
    title: `${g.sessions} visits · ${pct(g.engagedRate)} engaged · ${dur(g.avgSeconds)} avg · ${g.leads} new contacts`,
  }));

// ── Main ────────────────────────────────────────────────────────────────
export default function ConsoleAnalytics({ initialRange, initialTab, initialIncludeTest }: { initialRange: RangeKey; initialTab: TabKey; initialIncludeTest: boolean }) {
  const [range, setRange] = useState<RangeKey>(initialRange);
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [includeTest, setIncludeTest] = useState(initialIncludeTest);

  // Remember the view: in the URL (refresh, back/forward, shareable) and in a
  // cookie (opening Analytics from the menu or after a new login).
  useEffect(() => {
    const qs = new URLSearchParams({ range, tab });
    if (includeTest) qs.set("test", "1");
    const value = qs.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${value}`);
    document.cookie = `${ANALYTICS_VIEW_COOKIE}=${encodeURIComponent(value)}; path=/console; max-age=31536000; samesite=lax`;
  }, [range, tab, includeTest]);

  // Plain database read: safe on every switch. External APIs are only
  // called from the Refresh buttons and the once-a-day auto refresh.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/console/analytics?range=${range}${includeTest ? "&internal=1" : ""}`, { cache: "no-store" })
      .then((res) => readJson<Payload>(res))
      .then((body) => {
        if (cancelled) return;
        if (body.error) setError(body.error);
        else { setData(body); setError(null); }
      })
      .catch(() => { if (!cancelled) setError("Could not load analytics."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [range, nonce, includeTest]);

  const pickRange = (r: RangeKey) => {
    if (r === range) return;
    setLoading(true);
    setRange(r);
  };
  const reload = () => { setLoading(true); setNonce((n) => n + 1); };
  const report = data?.report;
  // Functional update so two refreshes finishing together both land, and a
  // result for a range the owner has since left is dropped.
  const mergeExternal = (forRange: RangeKey, external: Record<string, Ext>) =>
    setData((d) => d && d.range === forRange ? { ...d, external: { ...d.external, ...external } } : d);
  const ready = !loading && data?.range === range;

  return (
    <div className="min-w-0">
      <h1 className="font-display text-2xl font-semibold sm:text-3xl">Analytics</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Segmented value={range} options={RANGES} onChange={pickRange} />
        <CustomRangePicker range={range} onApply={pickRange} />
      </div>

      <nav className="mt-6 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${tab === t.key ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}>
            {t.label}
          </button>
        ))}
      </nav>

      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
      {!data && loading && <p className="mt-10 text-sm text-ink-soft">Loading…</p>}
      {data && report && (
        <div className={`mt-6 space-y-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {tab === "overview" && <Overview data={data} range={range} onTab={setTab} onSummary={(summary) => setData({ ...data, summary })} />}
          {tab === "traffic" && <Traffic report={report} />}
          {tab === "content" && <Content report={report} />}
          {tab === "conversions" && <Conversions report={report} />}
          {tab === "visitors" && <Visitors includeTest={includeTest} />}
          {tab === "search" && <Search data={data} range={range} ready={ready} onExternal={mergeExternal} />}
          {tab === "ga4" && <Ga4 data={data} range={range} ready={ready} onExternal={mergeExternal} />}
          {tab === "settings" && <SettingsTab data={data} onChange={reload} includeTest={includeTest} onToggleTest={() => { setLoading(true); setIncludeTest((v) => !v); }} />}
        </div>
      )}
    </div>
  );
}

/** "Custom" period: two branded date pickers in a small popover. */
function CustomRangePicker({ range, onApply }: { range: RangeKey; onApply: (r: RangeKey) => void }) {
  const current = parseCustomRange(range);
  const [open, setOpen] = useState(false);
  // Today in India, fixed when the picker first renders.
  const [today] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [from, setFrom] = useState(current?.from || "");
  const [to, setTo] = useState(current?.to || "");
  const valid = !!from && !!to && from <= to;
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className={`rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${current ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft hover:text-ink"}`}>
        {current ? rangeLabel(range) : "Custom"}
      </button>
      {open && (
        <div className="absolute left-0 z-40 mt-2 w-72 rounded-2xl border border-line bg-paper p-4 shadow-xl">
          <p className="mb-3 text-sm font-medium">Custom period (India time)</p>
          <div className="space-y-2">
            <BrandDatePicker value={from} onChange={setFrom} max={to || today} ariaLabel="Start date" placeholder="Start date" fullWidth variant="input" />
            <BrandDatePicker value={to} onChange={setTo} min={from || undefined} max={today} ariaLabel="End date" placeholder="End date" fullWidth variant="input" />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={btn} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className={btnDark} disabled={!valid} onClick={() => { onApply(customRange(from, to)); setOpen(false); }}>Apply</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Overview ────────────────────────────────────────────────────────────
const TREND_METRICS = [
  { key: "sessions", label: "Visits" },
  { key: "visitors", label: "Visitors" },
  { key: "pageviews", label: "Page views" },
  { key: "leads", label: "New contacts" },
] as const;
type TrendKey = (typeof TREND_METRICS)[number]["key"];

function Overview({ data, range, onTab, onSummary }: { data: Payload; range: RangeKey; onTab: (t: TabKey) => void; onSummary: (s: Summary) => void }) {
  const { report } = data;
  const c = report.kpis.current;
  const p = report.kpis.previous;
  const o = report.outcomes.current;
  const op = report.outcomes.previous;
  const [metric, setMetric] = useState<TrendKey>("sessions");
  const spark = (k: TrendKey) => report.daily.map((d) => d[k]);
  const more = (t: TabKey, label: string) => (
    <button type="button" onClick={() => onTab(t)} className="text-xs font-medium text-ink-soft hover:text-ink">{label} →</button>
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Visitors" value={fmt(c.visitors)} cur={c.visitors} prev={p.visitors} spark={spark("visitors")} />
        <StatCard label="Visits" value={fmt(c.sessions)} cur={c.sessions} prev={p.sessions} spark={spark("sessions")} />
        <StatCard label="New contacts from the site" value={fmt(c.leads)} cur={c.leads} prev={p.leads} spark={spark("leads")} />
        <StatCard label="Page views" value={fmt(c.pageviews)} cur={c.pageviews} prev={p.pageviews} spark={spark("pageviews")} />
        <StatCard label="Avg engaged time" value={dur(c.avgEngagedSeconds)} cur={c.avgEngagedSeconds} prev={p.avgEngagedSeconds} hint="Visible-tab time only" />
        <StatCard label="Bounce rate" value={pct(c.bounceRate)} cur={c.bounceRate} prev={p.bounceRate} invert hint="Left within 10 seconds without opening another page" />
        <StatCard label="Visit to contact rate" value={pct(c.conversionRate, 1)} cur={c.conversionRate} prev={p.conversionRate} />
        <StatCard label="Course enrolments" value={fmt(o.enrollments)} cur={o.enrollments} prev={op.enrollments} />
      </div>

      {report.daily.length > 1 && (
        <Card title="Trend" action={<Segmented size="xs" value={metric} options={[...TREND_METRICS]} onChange={setMetric} />}>
          <TrendArea data={report.daily} dataKey={metric} label={TREND_METRICS.find((m) => m.key === metric)!.label} />
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        <Card title="What stands out" className="lg:col-span-2">
          <ul className="space-y-3">
            {report.insights.map((i, k) => (
              <li key={k} className="flex gap-3 text-sm">
                <span className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${i.level === "good" ? "bg-emerald-50 text-emerald-700" : i.level === "warn" ? "bg-amber-50 text-amber-700" : "bg-paper-soft text-ink-soft"}`}>
                  {i.level === "good" ? "↑" : i.level === "warn" ? "!" : "i"}
                </span>
                <span className="min-w-0"><strong className="font-medium">{i.title}.</strong> <span className="text-ink-soft">{i.detail}</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <AiSummary data={data} range={range} onSummary={onSummary} className="lg:col-span-3" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Where visits came from" action={more("traffic", "All traffic")}>
          <BarList items={groupItems(report.channels)} valueLabel="Visits" title="Channels" />
        </Card>
        <Card title="Most read pages" action={more("content", "All pages")}>
          <BarList items={report.pages.map((pg) => ({ key: pg.path, label: pg.path, value: pg.views, meta: pg.avgReadSeconds ? `${dur(pg.avgReadSeconds)} read` : undefined }))} valueLabel="Views" title="Pages" />
        </Card>
        <Card title="Countries" action={more("traffic", "Cities and more")}>
          <BarList items={groupItems(report.countries, (g) => countryLabel(g.key))} valueLabel="Visits" title="Countries" />
        </Card>
        <Card title="How new contacts signed up" action={more("conversions", "Conversions")}>
          <BarList items={report.signupSources.map((s) => ({ key: s.source, label: s.label, value: s.contacts, meta: s.topDetail || undefined }))} valueLabel="Contacts" empty="No new contacts in this period." color={SERIES[2]} title="Signup sources" />
        </Card>
      </div>
    </>
  );
}

function AiSummary({ data, range, onSummary, className }: { data: Payload; range: RangeKey; onSummary: (s: Summary) => void; className?: string }) {
  const options = data.aiModels.map((m) => ({ value: `${m.provider}:${m.model}`, label: m.label }));
  const [choice, setChoice] = useState(options[0]?.value || "");
  const [err, setErr] = useState<string | null>(null);
  const running = data.summary?.status === "running";

  // Poll a running job until it finishes.
  useEffect(() => {
    if (!running || !data.summary) return;
    const id = data.summary.id;
    const t = setInterval(async () => {
      const res = await fetch(`/api/console/analytics/summary?id=${id}`, { cache: "no-store" });
      const body = await readJson<NonNullable<Summary>>(res);
      if (body.error && !body.status) return;
      if (body.status === "failed") { setErr(body.error || "Summary failed."); onSummary(null); clearInterval(t); }
      else if (body.status === "done") { onSummary(body); clearInterval(t); }
    }, 3000);
    return () => clearInterval(t);
  }, [running, data.summary, onSummary]);

  const [copied, setCopied] = useState(false);
  const text = data.summary?.summary || "";
  const heading = `Analytics summary: ${rangeLabel(range)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${heading}

${text}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr("Could not copy. Select the text and copy it instead.");
    }
  }

  function download() {
    const blob = new Blob([`# ${heading}

${text}
`], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-summary-${range.replace(/[^a-z0-9-]+/gi, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    if (!data.summary) return;
    await fetch(`/api/console/analytics/summary?id=${data.summary.id}`, { method: "DELETE" });
    onSummary(null);
  }

  async function run() {
    setErr(null);
    const [provider, model] = choice.split(":");
    const res = await fetch("/api/console/analytics/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ range, provider, model }) });
    const body = await readJson<{ id: number }>(res);
    if (body.error) return setErr(body.error);
    onSummary({ id: body.id, provider, model, summary: null, status: "running", error: null, createdAt: new Date().toISOString() });
  }

  return (
    <Card title={`AI summary: ${rangeLabel(range)}`} subtitle="Covers exactly the period selected above. Only totals are sent, never contact details." className={className}>
      {!options.length ? (
        <p className="text-sm text-ink-soft">Add an OpenAI, Gemini or Anthropic API key to the server to turn this on.</p>
      ) : (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <BrandSelect value={choice} onChange={setChoice} options={options} ariaLabel="AI model" compact className="min-w-[200px] flex-1 sm:flex-none" />
          <button type="button" onClick={run} disabled={running || !choice} className={btnDark}>
            {running ? "Writing…" : data.summary?.summary ? "Write a new summary" : "Generate summary"}
          </button>
        </div>
      )}
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {running && (
        <div className="flex items-center gap-3 rounded-xl bg-paper-soft px-4 py-3 text-sm text-ink-soft">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-ink" />
          Writing your summary. This usually takes 20 to 60 seconds; you can keep using the page.
        </div>
      )}
      {!running && data.summary?.summary && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-soft">Written {ago(data.summary.createdAt)} with {data.summary.model}.</p>
            <div className="flex gap-1.5">
              <button type="button" onClick={copy} className={btn}>{copied ? "Copied" : "Copy"}</button>
              <button type="button" onClick={download} className={btn}>Download</button>
              <button type="button" onClick={remove} className={btn}>Delete</button>
            </div>
          </div>
          <div className="max-h-[420px] overflow-y-auto pr-1"><Markdown text={data.summary.summary} /></div>
          <p className="mt-3 text-[11px] text-ink-soft">Only this one summary is kept for this period. Writing a new one replaces it; Delete erases it from the server.</p>
        </>
      )}
      {!running && !data.summary?.summary && options.length > 0 && !err && (
        <p className="text-sm text-ink-soft">No summary saved for {rangeLabel(range)} yet. Each period keeps its own summary, so switch periods to see earlier ones, or click Generate summary.</p>
      )}
    </Card>
  );
}

// ── Traffic ─────────────────────────────────────────────────────────────
function Traffic({ report }: { report: Report }) {
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Channels" subtitle="Grouped like GA4, plus a separate group for AI assistants">
          <BarList items={groupItems(report.channels)} valueLabel="Visits" limit={8} title="Channels" />
        </Card>
        <Card title="Sources and referrers" subtitle="The exact site or tag that sent each visit">
          <BarList items={groupItems(report.sources)} valueLabel="Visits" limit={8} title="Sources" />
        </Card>
        <Card title="Countries">
          <BarList items={groupItems(report.countries, (g) => countryLabel(g.key))} valueLabel="Visits" limit={8} title="Countries" />
        </Card>
        <Card title="Cities">
          <BarList items={groupItems(report.cities)} valueLabel="Visits" limit={8} title="Cities" />
        </Card>
        <Card title="Devices">
          <Donut data={report.devices.map((d) => ({ name: d.key, value: d.sessions }))} />
        </Card>
        <Card title="Browsers">
          <BarList items={groupItems(report.browsers)} valueLabel="Visits" limit={5} title="Browsers" />
        </Card>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <Card title="What visitors told us" subtitle="New visitors with no known source are asked once how they found the page">
          <BarList items={groupItems(report.foundVia)} valueLabel="Answers" limit={8} color={SERIES[2]} empty="No answers yet in this period." title="How visitors found you" />
          {report.foundViaOther.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-line pt-3 text-xs text-ink-soft">
              {report.foundViaOther.map((o) => (
                <li key={o.text}>&ldquo;{o.text}&rdquo;{o.count > 1 ? ` × ${o.count}` : ""}</li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Opened inside an app" subtitle="In-app browsers send no referrer, but the app names itself">
          <BarList items={groupItems(report.apps)} valueLabel="Visits" limit={8} empty="No in-app visits recorded in this period." title="Apps" />
        </Card>
        <Card title="Pages with no known source" subtitle="Direct visits by landing page. A deep page here is usually shared in a group or an AI chat app.">
          <BarList items={groupItems(report.unknownPages)} valueLabel="Visits" limit={8} title="Direct landing pages" />
        </Card>
      </div>
      <Card title="Campaigns" subtitle="Links tagged with utm_campaign">
        <BarList items={groupItems(report.campaigns)} valueLabel="Visits" empty="No tagged campaign visits in this period." title="Campaigns" />
      </Card>
      <Card title="When people visit" subtitle="Visits by hour, India time">
        <HourlyBars data={report.hourly} />
      </Card>
    </>
  );
}

// ── Content ─────────────────────────────────────────────────────────────
function Content({ report }: { report: Report }) {
  return (
    <>
      <Card title="Site sections" subtitle="Every page, including new ones, is grouped by its section automatically">
        <BarList
          items={report.sections.map((s) => ({
            key: s.section, label: s.section, value: s.views,
            meta: [`${s.pages} page${s.pages === 1 ? "" : "s"}`, s.avgReadSeconds ? `${dur(s.avgReadSeconds)} read` : "", s.leads ? `${s.leads} contacts` : ""].filter(Boolean).join(" · "),
          }))}
          valueLabel="Views" limit={10} title="Site sections"
        />
      </Card>
      <Card title="Pages" subtitle="How much people actually read. Read time counts only while the tab is visible.">
        <DataTable<PageRow>
          rows={report.pages}
          searchKey={(r) => r.path}
          initialSort="views"
          cols={[
            { key: "path", label: "Page", render: (r) => <span title={r.path}>{r.path}</span>, sort: (r) => r.path, width: "40%" },
            { key: "views", label: "Views", render: (r) => fmt(r.views), sort: (r) => r.views, align: "right" },
            { key: "read", label: "Avg read", render: (r) => dur(r.avgReadSeconds), sort: (r) => r.avgReadSeconds, align: "right" },
            { key: "scroll", label: "Scroll", render: (r) => <ScrollBar value={r.avgScroll} />, sort: (r) => r.avgScroll, align: "right", hideOnMobile: true },
            { key: "exit", label: "Exit rate", render: (r) => pct(r.exitRate), sort: (r) => r.exitRate, align: "right", hideOnMobile: true },
            { key: "leads", label: "Contacts", render: (r) => fmt(r.leads), sort: (r) => r.leads, align: "right" },
          ]}
        />
      </Card>
      <Card title="Landing pages" subtitle="Where visits start, and how well each first page holds people">
        <DataTable<Group>
          rows={report.landingPages}
          searchKey={(r) => r.key}
          initialSort="visits"
          cols={[
            { key: "page", label: "Page", render: (r) => <span title={r.key}>{r.key}</span>, sort: (r) => r.key, width: "40%" },
            { key: "visits", label: "Visits", render: (r) => fmt(r.sessions), sort: (r) => r.sessions, align: "right" },
            { key: "bounce", label: "Bounce", render: (r) => pct(1 - r.engagedRate), sort: (r) => 1 - r.engagedRate, align: "right" },
            { key: "time", label: "Avg time", render: (r) => dur(r.avgSeconds), sort: (r) => r.avgSeconds, align: "right", hideOnMobile: true },
            { key: "leads", label: "Contacts", render: (r) => fmt(r.leads), sort: (r) => r.leads, align: "right" },
          ]}
        />
      </Card>
      <Card title="What people click" subtitle="Buttons, links, downloads and form submits">
        <DataTable<ClickRow>
          rows={report.clicks}
          searchKey={(r) => `${r.label} ${r.target} ${r.onPath}`}
          initialSort="clicks"
          cols={[
            {
              key: "what", label: "Clicked", width: "45%", sort: (r) => r.label || "",
              render: (r) => (
                <span className="block truncate" title={`${r.label || ""} ${r.target || ""}`}>
                  <span className="mr-2 rounded-full bg-paper-soft px-2 py-0.5 text-[11px] text-ink-soft">{r.type.replace("_", " ")}</span>
                  {r.label || r.target || "-"}
                  {r.target && r.label ? <span className="ml-1.5 text-xs text-ink-soft">→ {r.target}</span> : null}
                </span>
              ),
            },
            { key: "on", label: "On page", render: (r) => <span title={r.onPath || ""}>{r.onPath || "-"}</span>, hideOnMobile: true },
            { key: "clicks", label: "Clicks", render: (r) => fmt(r.clicks), sort: (r) => r.clicks, align: "right" },
          ]}
        />
      </Card>
    </>
  );
}

// ── Conversions ─────────────────────────────────────────────────────────
function Conversions({ report }: { report: Report }) {
  const o = report.outcomes.current;
  const op = report.outcomes.previous;
  const leadPages = report.pages.filter((p) => p.leads > 0);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="New contacts (all sources)" value={fmt(o.newContacts)} cur={o.newContacts} prev={op.newContacts} />
        <StatCard label="Course enrolments" value={fmt(o.enrollments)} cur={o.enrollments} prev={op.enrollments} />
        <StatCard label="Purchases" value={fmt(o.purchases)} cur={o.purchases} prev={op.purchases} />
        <StatCard label="Revenue" value={o.revenueUsd ? `₹${fmt(o.revenueInr)} + $${fmt(o.revenueUsd)}` : `₹${fmt(o.revenueInr)}`} cur={o.revenueInr + o.revenueUsd * 85} prev={op.revenueInr + op.revenueUsd * 85} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Website funnel" subtitle="Every visit in this period. The biggest drop is where to work first.">
          <Funnel steps={report.siteFunnel} />
        </Card>
        <Card title="Contact journey" subtitle="Contacts created in this period, followed through email, course and payment">
          <Funnel steps={report.contactFunnel} />
        </Card>
        <Card title="How new contacts signed up" subtitle="Newsletter, forms, guides, accounts, courses and more">
          <BarList items={report.signupSources.map((s) => ({ key: s.source, label: s.label, value: s.contacts, meta: s.topDetail || undefined }))} valueLabel="Contacts" limit={8} empty="No new contacts in this period." color={SERIES[2]} title="Signup sources" />
        </Card>
        <Card title="Pages where visitors became contacts">
          <BarList items={leadPages.map((p) => ({ key: p.path, label: p.path, value: p.leads }))} valueLabel="Contacts" limit={8} empty="No website visit turned into a contact in this period." color={SERIES[2]} title="Converting pages" />
        </Card>
      </div>
    </>
  );
}

// ── Visitors ────────────────────────────────────────────────────────────
function Visitors({ includeTest }: { includeTest: boolean }) {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "contacts" | "leads">("all");
  const [page, setPage] = useState(0);
  useEffect(() => {
    fetch("/api/console/analytics/sessions?limit=200").then((r) => readJson<{ sessions: SessionRow[] }>(r)).then((b) => setRows(b.sessions || [])).catch(() => setRows([]));
  }, []);
  if (!rows) return <p className="text-sm text-ink-soft">Loading recent visits…</p>;
  const shown = rows
    .filter((r) => includeTest || !r.isTest)
    .filter((r) => (filter === "all" ? true : filter === "contacts" ? !!r.contactId : r.leadType === "new"));
  const per = 20;
  const pages = Math.max(1, Math.ceil(shown.length / per));
  const p = Math.min(page, pages - 1);
  return (
    <Card
      title="Recent visits"
      subtitle="Click a visit to see each page in order, how long they read, how far they scrolled and what they clicked"
      action={<Segmented size="xs" value={filter} onChange={(f) => { setFilter(f); setPage(0); }} options={[{ key: "all", label: "All" }, { key: "contacts", label: "Known contacts" }, { key: "leads", label: "Became a contact" }]} />}
    >
      {!shown.length && <p className="py-8 text-center text-sm text-ink-soft">No visits yet.</p>}
      <ul className="divide-y divide-line">
        {shown.slice(p * per, p * per + per).map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-start gap-3 py-3 text-left">
              <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${s.contactId ? "bg-ink text-paper" : "bg-paper-soft text-ink-soft"}`}>
                {s.contactId ? (s.contactName || s.contactEmail || "?").slice(0, 1).toUpperCase() : s.isNewVisitor ? "N" : "R"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                  <span className="truncate">{s.contactId ? (s.contactName || s.contactEmail) : s.isNewVisitor ? "New visitor" : "Returning visitor"}</span>
                  {s.leadType === "new" && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">became a contact</span>}
                  {s.isTest && <span className="rounded-full bg-paper-soft px-2 py-0.5 text-[11px] text-ink-soft">test visit (you)</span>}
                  {s.foundVia && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">said: {s.foundVia}</span>}
                </span>
                <span className="block truncate text-xs text-ink-soft">
                  {s.channelLabel}{s.source ? ` · ${s.source}` : ""}{s.app ? ` · opened in ${s.app}` : ""} · {s.city ? `${s.city}, ` : ""}{s.country ? countryLabel(s.country) : "Unknown"} · {s.device}
                </span>
                <span className="block truncate text-xs text-ink-soft">{s.landingPath}{s.landingQuery ? `?${s.landingQuery}` : ""} → {s.exitPath}</span>
              </span>
              <span className="shrink-0 text-right text-xs text-ink-soft">
                {istTime(s.startedAt)}<br />{s.pageviews} page{s.pageviews === 1 ? "" : "s"} · {dur(s.engagedSeconds)}
              </span>
            </button>
            {open === s.id && <SessionTimeline id={s.id} contactId={s.contactId} />}
          </li>
        ))}
      </ul>
      <Pager page={p} pages={pages} total={shown.length} onPage={setPage} />
    </Card>
  );
}

function SessionTimeline({ id, contactId }: { id: string; contactId: number | null }) {
  const [d, setD] = useState<SessionDetail | null>(null);
  useEffect(() => {
    fetch(`/api/console/analytics/sessions/${id}`).then((r) => readJson<SessionDetail>(r)).then(setD).catch(() => setD({ pageviews: [], events: [] }));
  }, [id]);
  if (!d) return <p className="pb-3 pl-11 text-xs text-ink-soft">Loading…</p>;
  const items = [
    ...d.pageviews.map((p) => ({ at: p.at, page: true, node: <><strong className="font-medium">{p.path}</strong><span className="text-ink-soft"> · read {dur(p.seconds)} · scrolled {p.scroll}%</span></> })),
    ...(d.events || []).map((e) => ({ at: e.at, page: false, node: <span className="text-ink-soft">{e.type === "identify" ? (e.label === "new" ? "Became a contact here" : "Recognised as a contact") : `${e.type.replace("_", " ")}: ${e.label || ""}${e.target ? ` → ${e.target}` : ""}`}</span> })),
  ].sort((a, z) => a.at.localeCompare(z.at));
  return (
    <div className="mb-3 ml-11 rounded-xl bg-paper-soft p-3">
      <ol className="relative space-y-2 border-l border-line pl-4 text-xs">
        {items.map((it, i) => (
          <li key={i} className="relative">
            <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-paper-soft ${it.page ? "bg-ink" : "bg-line"}`} />
            <span className="mr-2 tabular-nums text-ink-soft">{new Date(it.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}</span>
            <span className="break-words">{it.node}</span>
          </li>
        ))}
      </ol>
      {contactId && <Link href={`/console/contacts/c-${contactId}`} className="mt-3 inline-block text-xs font-medium underline">Open contact and customer journey</Link>}
    </div>
  );
}

// ── Search engines ──────────────────────────────────────────────────────
type OnExternal = (range: RangeKey, e: Record<string, Ext>) => void;

function useRefresh(range: RangeKey, onExternal: OnExternal) {
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = async (source: string) => {
    setBusy(source);
    try {
      const res = await fetch("/api/console/analytics/refresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source, range }) });
      const body = await readJson<{ results?: Record<string, Ext> }>(res);
      if (body.results) onExternal(range, body.results);
    } finally {
      setBusy(null);
    }
  };
  return { busy, refresh };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const AUTO_KEY = "im_analytics_auto";

function lastAutoAttempt(key: string): number {
  try { return Number((JSON.parse(localStorage.getItem(AUTO_KEY) || "{}") as Record<string, number>)[key]) || 0; } catch { return 0; }
}
function markAutoAttempt(key: string) {
  try {
    const all = JSON.parse(localStorage.getItem(AUTO_KEY) || "{}") as Record<string, number>;
    for (const k of Object.keys(all)) if (Date.now() - all[k] > DAY_MS) delete all[k];
    all[key] = Date.now();
    localStorage.setItem(AUTO_KEY, JSON.stringify(all));
  } catch { /* storage blocked: the saved copy's age still limits calls */ }
}

/** Opening a source refreshes it by itself, at most once a day per source and
 * range: skipped while the saved copy is under 24 hours old, or when an auto
 * refresh was already tried in the last 24 hours (so a failing API is not
 * called on every click). The Refresh buttons always work. */
function useDailyAutoRefresh(source: string, ext: Ext | undefined, range: RangeKey, ready: boolean, busy: string | null, refresh: (s: string) => Promise<void>) {
  useEffect(() => {
    if (!ready || busy) return;
    const savedAt = ext?.fetchedAt ? Date.parse(ext.fetchedAt) : 0;
    if (Date.now() - savedAt < DAY_MS) return;
    const key = `${source}:${range}`;
    if (Date.now() - lastAutoAttempt(key) < DAY_MS) return;
    markAutoAttempt(key);
    void refresh(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the source, range or loaded data changes, not on every refresh identity
  }, [source, range, ready, ext?.fetchedAt]);
}

function SourceStatus({ ext, fetching }: { ext: Ext | undefined; fetching?: boolean }) {
  if (fetching && !ext?.fetchedAt) return <p className="text-xs text-ink-soft">Fetching the latest numbers…</p>;
  if (!ext) return null;
  return (
    <div className="text-xs">
      {ext.fetchedAt && <span className="text-ink-soft">Saved {istTime(ext.fetchedAt)}{ext.stale ? " · latest refresh failed, showing the previous copy" : ""}</span>}
      {ext.error && <p className={`${ext.fetchedAt ? "mt-1" : ""} text-red-600`}>{ext.error}</p>}
      {ext.note && <p className="mt-1 text-ink-soft">{ext.note}</p>}
    </div>
  );
}

type SearchRow = { query?: string; page?: string; country?: string; clicks: number; impressions: number; ctr?: number; position?: number };
const ctrOf = (r: SearchRow) => r.ctr ?? r.clicks / Math.max(1, r.impressions);

const ENGINES = [
  { key: "search_console", label: "Google" },
  { key: "bing", label: "Bing" },
  { key: "yandex", label: "Yandex" },
] as const;
type EngineKey = (typeof ENGINES)[number]["key"];

function Search({ data, range, ready, onExternal }: { data: Payload; range: RangeKey; ready: boolean; onExternal: OnExternal }) {
  const { busy, refresh } = useRefresh(range, onExternal);
  const [engine, setEngine] = useState<EngineKey>("search_console");
  const [metric, setMetric] = useState<"clicks" | "impressions">("clicks");
  const ext = data.external[engine];
  useDailyAutoRefresh(engine, ext, range, ready, busy, refresh);
  const ok = !!ext?.fetchedAt;
  const queries = arr<SearchRow>(ext?.queries);
  const pagesRows = arr<SearchRow>(ext?.pages);
  const opp = queries.filter((r) => r.impressions >= 50 && ctrOf(r) < 0.02 && (r.position ?? 0) <= 20);
  const cols = (first: "query" | "page"): Col<SearchRow>[] => [
    { key: first, label: first === "query" ? "Query" : "Page", width: "46%", sort: (r) => String(r[first] || ""), render: (r) => { const v = first === "page" ? shortUrl(String(r.page)) : String(r.query); return <span title={v}>{v}</span>; } },
    { key: "clicks", label: "Clicks", render: (r) => fmt(r.clicks), sort: (r) => r.clicks, align: "right" },
    { key: "impr", label: "Impr.", render: (r) => fmt(r.impressions), sort: (r) => r.impressions, align: "right" },
    { key: "ctr", label: "CTR", render: (r) => pct(ctrOf(r), 1), sort: (r) => ctrOf(r), align: "right", hideOnMobile: true },
    { key: "pos", label: "Position", render: (r) => r.position ?? "-", sort: (r) => r.position ?? 999, align: "right", hideOnMobile: true },
  ];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={engine} options={[...ENGINES]} onChange={setEngine} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btn} disabled={!!busy} onClick={() => refresh(engine)}>{busy === engine ? "Refreshing…" : `Refresh ${ENGINES.find((e) => e.key === engine)!.label}`}</button>
          <button type="button" className={btnDark} disabled={!!busy} onClick={() => refresh("all")}>{busy === "all" ? "Refreshing…" : "Refresh all sources"}</button>
        </div>
      </div>
      <p className="text-xs text-ink-soft">Each engine refreshes by itself when you open it, once a day. Use Refresh any time for the latest numbers.</p>
      <SourceStatus ext={ext} fetching={busy === engine || busy === "all"} />

      {ok && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Clicks from search" value={fmt(Number(ext.clicks))} />
            <StatCard label="Impressions" value={fmt(Number(ext.impressions))} />
            <StatCard label="Click rate" value={pct(Number(ext.ctr ?? (Number(ext.clicks) / Math.max(1, Number(ext.impressions)))), 1)} />
            {ext.position !== undefined
              ? <StatCard label="Avg position" value={Number(ext.position).toFixed(1)} />
              : engine === "yandex" && ext.searchablePages !== null && ext.searchablePages !== undefined
                ? <StatCard label="Pages in Yandex" value={fmt(Number(ext.searchablePages))} />
                : <StatCard label="Queries tracked" value={fmt(queries.length)} />}
          </div>
          {arr(ext.daily).length > 1 && (
            <Card title="Search trend" action={<Segmented size="xs" value={metric} onChange={setMetric} options={[{ key: "clicks", label: "Clicks" }, { key: "impressions", label: "Impressions" }]} />}>
              <TrendArea data={arr(ext.daily)} dataKey={metric} label={metric === "clicks" ? "Clicks" : "Impressions"} height={220} />
            </Card>
          )}
          {opp.length > 0 && (
            <Card title="Quick wins" subtitle="Shown often, clicked rarely. A sharper title and description could lift clicks without ranking higher.">
              <BarList items={opp.map((q) => ({ key: String(q.query), label: String(q.query), value: q.impressions, meta: `position ${q.position}, ${q.clicks} clicks` }))} valueLabel="Impressions" color={SERIES[1]} title="Quick wins" />
            </Card>
          )}
          <Card title="Search queries">
            <DataTable<SearchRow> rows={queries} cols={cols("query")} searchKey={(r) => String(r.query)} initialSort="impr" />
          </Card>
          {pagesRows.length > 0 && (
            <Card title="Pages in search">
              <DataTable<SearchRow> rows={pagesRows} cols={cols("page")} searchKey={(r) => String(r.page)} initialSort="impr" />
            </Card>
          )}
          {engine === "search_console" && arr<SearchRow>(ext.countries).length > 0 && (
            <Card title="Search impressions by country" subtitle="Google reports 3-letter country codes">
              <BarList items={arr<SearchRow>(ext.countries).map((c) => ({ key: String(c.country), label: String(c.country).toUpperCase(), value: c.impressions, meta: c.clicks ? `${c.clicks} clicks` : undefined }))} valueLabel="Impressions" title="Countries" />
            </Card>
          )}
        </>
      )}
    </>
  );
}

// ── GA4 cross-check ─────────────────────────────────────────────────────
function CompareRow({ label, ours, ga, format = fmt }: { label: string; ours: number; ga: number; format?: (n: number) => string }) {
  const max = Math.max(ours, ga, 1);
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm"><span>{label}</span></div>
      {[{ name: "Our tracking", v: ours, c: SERIES[0] }, { name: "GA4", v: ga, c: SERIES[1] }].map((b) => (
        <div key={b.name} className="mb-1 flex items-center gap-3 text-xs">
          <span className="w-24 shrink-0 text-ink-soft">{b.name}</span>
          <div className="h-2.5 flex-1 rounded-full bg-paper-soft">
            <div className="h-2.5 rounded-full" style={{ width: `${Math.max(1, (b.v / max) * 100)}%`, background: b.c }} />
          </div>
          <span className="w-14 shrink-0 text-right font-medium tabular-nums">{format(b.v)}</span>
        </div>
      ))}
    </div>
  );
}

function Ga4({ data, range, ready, onExternal }: { data: Payload; range: RangeKey; ready: boolean; onExternal: OnExternal }) {
  const { busy, refresh } = useRefresh(range, onExternal);
  const ga = data.external.ga4;
  useDailyAutoRefresh("ga4", ga, range, ready, busy, refresh);
  const fp = data.report.kpis.current;
  const ok = !!ga?.fetchedAt;
  const rows = (key: string, label: string, valueKey: string) =>
    arr<Record<string, string | number>>(ga?.[key]).map((r) => ({ key: String(r[label]), label: String(r[label]), value: Number(r[valueKey]) || 0 }));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-ink-soft">
          GA4 stays on for a few weeks as a second opinion. It usually counts fewer visits than our tracking because ad blockers stop it.
        </p>
        <button type="button" className={btnDark} disabled={!!busy} onClick={() => refresh("ga4")}>{busy ? "Refreshing…" : "Refresh GA4"}</button>
      </div>
      <SourceStatus ext={ga} fetching={!!busy} />
      {ok && (
        <>
          <Card title="Our tracking vs GA4">
            <div className="grid gap-5 md:grid-cols-2">
              <CompareRow label="Visits" ours={fp.sessions} ga={Number(ga.sessions)} />
              <CompareRow label="Visitors" ours={fp.visitors} ga={Number(ga.users)} />
              <CompareRow label="Page views" ours={fp.pageviews} ga={Number(ga.pageViews)} />
              <CompareRow label="Bounce rate" ours={fp.bounceRate} ga={Number(ga.bounceRate)} format={(n) => pct(n)} />
            </div>
          </Card>
          <div className="grid gap-5 md:grid-cols-2">
            <Card title="GA4 channels"><BarList items={rows("channels", "channel", "sessions")} valueLabel="Sessions" color={SERIES[1]} title="GA4 channels" /></Card>
            <Card title="GA4 countries"><BarList items={rows("countries", "country", "sessions")} valueLabel="Sessions" color={SERIES[1]} title="GA4 countries" /></Card>
            <Card title="GA4 landing pages"><BarList items={rows("landingPages", "page", "sessions")} valueLabel="Sessions" color={SERIES[1]} title="GA4 landing pages" /></Card>
            <Card title="GA4 source / medium"><BarList items={rows("sourceMedium", "source", "sessions")} valueLabel="Sessions" color={SERIES[1]} title="GA4 source / medium" /></Card>
          </div>
        </>
      )}
    </>
  );
}

// ── Settings ────────────────────────────────────────────────────────────
function SettingsTab({ data, onChange, includeTest, onToggleTest }: { data: Payload; onChange: () => void; includeTest: boolean; onToggleTest: () => void }) {
  const [exclusions, setExclusions] = useState<{ id: number; cidr: string; label: string | null }[]>([]);
  const [cidr, setCidr] = useState("");
  const [label, setLabel] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/console/analytics/exclusions").then((r) => readJson<{ exclusions: typeof exclusions }>(r)).then((b) => setExclusions(b.exclusions || [])).catch(() => {});
  }, []);
  async function addExclusion(value: string, lbl: string) {
    setMsg(null);
    const res = await fetch("/api/console/analytics/exclusions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cidr: value, label: lbl }) });
    const body = await readJson<{ exclusions: typeof exclusions }>(res);
    if (body.error) return setMsg(body.error);
    setExclusions(body.exclusions);
    setCidr("");
    setLabel("");
    onChange();
  }
  async function removeExclusion(id: number) {
    const res = await fetch(`/api/console/analytics/exclusions?id=${id}`, { method: "DELETE" });
    const body = await readJson<{ exclusions: typeof exclusions }>(res);
    if (!body.error) setExclusions(body.exclusions);
    onChange();
  }
  const s = data.settings;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Bot filtering" subtitle="Only visits from real people are counted">
        <p className="text-sm">
          {data.report.botVisits > 0
            ? `${fmt(data.report.botVisits)} bot visit${data.report.botVisits === 1 ? "" : "s"} left out in the selected period.`
            : "No bot visits in the selected period."}
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          A visit counts once it shows a sign of a real person: a scroll, tap, click or key press, a second page, 10 seconds of reading, or becoming a contact. Automated browsers that open one page and do nothing are kept out of every number here, the same way GA4 leaves them out.
        </p>
      </Card>
      <Card title="Your own visits (test visits)" subtitle="Recorded so you can check tracking works, hidden from the numbers unless you switch them on">
        <button type="button" role="switch" aria-checked={!includeTest} onClick={onToggleTest}
          className="mb-4 flex w-full items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-left text-sm">
          <span>
            <span className="font-medium">Hide my test visits from the numbers</span>
            <span className="block text-xs text-ink-soft">
              {data.report.testVisits > 0 ? `${data.report.testVisits} test visit${data.report.testVisits === 1 ? "" : "s"} in the selected period.` : "No test visits in the selected period."} Turn off to check your own visits are tracked.
            </span>
          </span>
          <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${includeTest ? "bg-line" : "bg-ink"}`}>
            <span className={`absolute top-1 h-4 w-4 rounded-full bg-paper transition-all ${includeTest ? "left-1" : "left-6"}`} />
          </span>
        </button>
        <p className="text-sm text-ink-soft">
          Any browser logged in to this console counts as a test visitor for a year. Mark IP addresses to cover a whole connection (home, office, phone hotspot). GA4 and Meta never load for test visitors. Home connections change IP from time to time, so check back if your visits stop showing as test visits.
        </p>
        {data.me.ip && (
          <p className="mt-4 text-sm">
            Your current IP: <strong>{data.me.ip}</strong>{" "}
            {data.me.ipExcluded ? <span className="text-emerald-700">(marked as yours)</span> : (
              <button type="button" className={`${btn} ml-2`} onClick={() => addExclusion(data.me.ip!, "My connection")}>Mark this IP as mine</button>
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
        <ul className="mb-5 space-y-2 text-sm">
          <Status ok={s.googleServiceAccount} label="Google service account (GA4 + Search Console)" />
          <Status ok={s.bingApiKey} label="Bing Webmaster API key" />
          <Status ok={s.yandexOauthToken} label="Yandex Webmaster token" />
          <Status ok={Object.values(s.ai).some(Boolean)} label={`AI summary (${Object.entries(s.ai).filter(([, v]) => v).map(([k]) => k).join(", ") || "no key"})`} />
        </ul>
        <div className="space-y-4">
          <SettingField k="yandexOauthToken" label="Yandex OAuth token" secret help="An OAuth token with Yandex Webmaster access." current={s.yandexOauthToken ? "configured" : ""} onSaved={onChange} />
          <SettingField k="yandexHostId" label="Yandex host id (optional)" help="Found automatically. Only set it if you have several hosts, e.g. https:example.com:443" current={s.yandexHostId} onSaved={onChange} />
          <SettingField k="yandexRelayUrl" label="Yandex relay URL (optional)" help="Only needed if this server cannot reach api.webmaster.yandex.net." current={s.yandexRelayUrl} onSaved={onChange} />
        </div>
      </Card>
    </div>
  );
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${ok ? "bg-emerald-50 text-emerald-700" : "bg-paper-soft text-ink-soft"}`}>{ok ? "✓" : "·"}</span>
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
    const body = await readJson<object>(res);
    setState(body.error ? body.error : "Saved");
    if (!body.error) {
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
