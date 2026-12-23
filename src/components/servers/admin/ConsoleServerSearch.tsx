"use client";

import { useEffect, useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import ServerAdminNav from "@/components/servers/admin/ServerAdminNav";
import { Check, Copy, Search } from "lucide-react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { searchSettingsSchema, type SearchSettings } from "@/lib/servers/searchSettingsSchema";
import { formatMoney } from "@/lib/servers/pricing";

const input = "mt-1.5 block w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-accent";

export default function ConsoleServerSearch() {
  const [settings, setSettings] = useState<SearchSettings>(() => searchSettingsSchema.parse({}));
  const [version, setVersion] = useState(0);
  const [ready, setReady] = useState<{ decision?: boolean; protection?: boolean }>({});
  const [usage, setUsage] = useState<{ callsToday: number; topVisitorCallsToday: number }>({
    callsToday: 0,
    topVisitorCallsToday: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copiedEnv, setCopiedEnv] = useState(false);

  const [testQuery, setTestQuery] = useState("");
  const [testCategory, setTestCategory] = useState<"all" | "vps" | "gpu" | "cloud">("all");
  const [testBusy, setTestBusy] = useState(false);
  const [testResults, setTestResults] = useState<DirectoryProduct[] | null>(null);
  const [testNotice, setTestNotice] = useState("");

  useEffect(() => {
    const c = new AbortController();
    void fetch("/api/console/servers/search-settings", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        setSettings(b.settings);
        setVersion(b.version);
        setReady(b.readiness || {});
        if (b.usage) setUsage(b.usage);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : "Could not load search settings.");
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const r = await fetch("/api/console/servers/search-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings, version }),
      });
      const b = await r.json();
      if (!r.ok) throw Error(b.error);
      setVersion(b.version);
      setReady(b.readiness || {});
      if (b.usage) setUsage(b.usage);
      setMessage("Saved search settings. Native search always remains available.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save search settings.");
    } finally {
      setSaving(false);
    }
  }

  async function runNativeTest(e: React.FormEvent) {
    e.preventDefault();
    setTestBusy(true);
    setTestNotice("");
    try {
      const r = await fetch("/api/console/servers/search-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: testQuery, category: testCategory, sort: "cost" }),
      });
      const b = await r.json();
      if (!r.ok) throw Error(b.error || "Test search failed.");
      setTestResults((b.products ?? []).slice(0, 5));
      setTestNotice(b.notice || "");
    } catch (err) {
      setTestNotice(err instanceof Error ? err.message : "Could not run test.");
      setTestResults([]);
    } finally {
      setTestBusy(false);
    }
  }

  const globalPct = Math.min(100, Math.round((usage.callsToday / Math.max(1, settings.daily_calls)) * 100));
  const visitorPct = Math.min(100, Math.round((usage.topVisitorCallsToday / Math.max(1, settings.session_daily)) * 100));
  const withinLimits = globalPct < 90 && visitorPct < 90;

  return (
    <div className="space-y-6">
      <ServerAdminNav />

      <header>
        <h1 className="font-display text-3xl font-bold text-ink">Search assistance</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Native filtering runs first; AI only re-ranks approved matching plans via Pollinations.
        </p>
      </header>

      {/* Top Readiness Status Pills */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-white px-4 py-3 shadow-xs text-xs">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold ${
            ready.decision ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <Check className="h-3.5 w-3.5" aria-hidden />
          Model key: {ready.decision ? "Ready" : "Missing"}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold ${
            ready.protection ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <Check className="h-3.5 w-3.5" aria-hidden />
          Bot protection: {ready.protection ? "Ready" : "Missing"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
          <Check className="h-3.5 w-3.5" aria-hidden />
          Fallback: Active
        </span>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Left Column: Configuration */}
        <form onSubmit={save} className="rounded-2xl border border-line bg-white p-6 shadow-xs">
          <h2 className="font-display text-lg font-bold text-ink">Configuration</h2>
          <p className="mt-1 text-xs text-ink-soft">Manage AI re-ranking and usage thresholds</p>

          <fieldset disabled={loading || saving} className="mt-5 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
              <button
                type="button"
                aria-pressed={settings.enabled}
                onClick={() => setSettings({ ...settings, enabled: !settings.enabled })}
                className="flex items-center gap-3 text-sm font-semibold text-ink"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.enabled ? "bg-accent" : "bg-line"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.enabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </span>
                <span>Enable protected AI search</span>
              </button>
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${settings.enabled ? "text-emerald-700" : "text-ink-soft"}`}>
                <span className={`h-2 w-2 rounded-full ${settings.enabled ? "bg-emerald-600" : "bg-neutral-400"}`} />
                {settings.enabled ? "Active" : "Disabled"}
              </span>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-ink">Primary decision model</p>
              <BrandSelect
                value={settings.primary}
                options={[
                  { value: "microsoft-decision", label: "Microsoft Decision 1.1" },
                  { value: "span-lite", label: "Span-01 Lite" },
                ]}
                onChange={(v) => setSettings({ ...settings, primary: v as SearchSettings["primary"] })}
              />
              <p className="mt-1.5 text-xs text-ink-soft">
                Automatic fallback enabled if primary times out
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-ink">
                Global calls / day
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={settings.daily_calls}
                  onChange={(e) => setSettings({ ...settings, daily_calls: Number(e.target.value) })}
                  className={input}
                />
              </label>
              <label className="block text-xs font-medium text-ink">
                Searches / visitor / day
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={settings.session_daily}
                  onChange={(e) => setSettings({ ...settings, session_daily: Number(e.target.value) })}
                  className={input}
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper-soft/60 px-3.5 py-2.5 text-[11px] text-ink-soft">
              <code className="truncate font-mono">
                Env keys: SERVER_SEARCH_POLLINATIONS_KEY / POLLINATIONS_API_KEY
              </code>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText("SERVER_SEARCH_POLLINATIONS_KEY");
                    setCopiedEnv(true);
                    setTimeout(() => setCopiedEnv(false), 1800);
                  } catch { /* ignore */ }
                }}
                aria-label="Copy environment variable name"
                className="shrink-0 text-ink-soft hover:text-ink"
              >
                {copiedEnv ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </fieldset>

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <button
              type="button"
              disabled={loading || saving}
              onClick={() => setSettings(searchSettingsSchema.parse({}))}
              className="text-xs font-medium text-ink-soft hover:text-ink"
            >
              Reset defaults
            </button>
            <button
              type="submit"
              disabled={loading || saving}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save settings"}
            </button>
          </div>
        </form>

        {/* Right Column: Live Usage & Native Search Test */}
        <div className="space-y-6">
          {/* Today's AI Usage */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-ink">Today&apos;s AI Usage</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  withinLimits ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                }`}
              >
                {withinLimits ? "Within daily limits" : "Near limit"}
              </span>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              <div>
                <div className="flex justify-between font-medium text-ink">
                  <span>Global upstream calls</span>
                  <span className="tabular-nums">
                    {usage.callsToday} / {settings.daily_calls}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-soft">
                  <div
                    className={`h-full rounded-full ${globalPct >= 90 ? "bg-amber-500" : "bg-accent"}`}
                    style={{ width: `${globalPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-medium text-ink">
                  <span>Top single visitor</span>
                  <span className="tabular-nums">
                    {usage.topVisitorCallsToday} / {settings.session_daily}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-soft">
                  <div
                    className={`h-full rounded-full ${visitorPct >= 90 ? "bg-amber-500" : "bg-accent"}`}
                    style={{ width: `${visitorPct}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-soft">
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
              <span>
                {withinLimits ? "Within daily limits" : "Approaching limit"} · {globalPct}% used today
              </span>
            </p>
          </section>

          {/* Test Native Search (0 AI credits) */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-ink">Test Native Search</h2>
              <span className="rounded-full border border-line bg-paper-soft px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                0 AI credits
              </span>
            </div>

            <form onSubmit={runNativeTest} className="mt-4 space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft" aria-hidden />
                  <input
                    type="text"
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                    placeholder="e.g. 8GB RAM under $10"
                    className="w-full rounded-lg border border-line bg-paper py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-accent"
                  />
                </div>
                <button
                  type="submit"
                  disabled={testBusy}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {testBusy ? "Testing..." : "Run test"}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["all", "vps", "gpu", "cloud"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTestCategory(cat)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                      testCategory === cat
                        ? "border-accent bg-accent text-accent-on"
                        : "border-line bg-paper-soft text-ink-soft hover:text-ink"
                    }`}
                  >
                    {cat === "all" ? "All" : cat}
                  </button>
                ))}
              </div>
            </form>

            {testNotice && <p className="mt-3 text-xs text-amber-800">{testNotice}</p>}

            {testResults && (
              <div className="mt-4 divide-y divide-line border-t border-line pt-2">
                {testResults.length === 0 ? (
                  <p className="py-3 text-xs text-ink-soft">No matching plans for that query.</p>
                ) : (
                  testResults.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {p.provider_name} {p.name}
                        </p>
                        <p className="text-ink-soft">
                          {p.price?.amount != null
                            ? `${formatMoney(p.price.amount, p.price.currency)}/${p.price.period === "month" ? "mo" : "hr"}`
                            : "Price not listed"}
                          {p.ram_gb ? ` · ${p.ram_gb} GB RAM` : ""}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Check className="h-3 w-3" aria-hidden /> Native match
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            <p className="mt-3 text-[11px] text-ink-soft">
              Previewing exact native matching candidates passed to AI scorer
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
