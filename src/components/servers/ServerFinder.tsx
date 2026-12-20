"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, GitCompareArrows, Search, SlidersHorizontal, X } from "lucide-react";
import { decodeFinderState, defaultFilters, encodeFinderState, finderSchema, type FinderFilters, type FinderResponse } from "@/lib/servers/finder";
import { parseServerSearch } from "@/lib/servers/search";
import { HardwareFilters, ScenarioControls, ServerSelect } from "@/components/servers/ServerControls";
import ServerOfferCard from "@/components/servers/ServerOfferCard";
import ServerGuide from "@/components/servers/ServerGuide";
import ServerExtras from "@/components/servers/ServerExtras";
import { DEFAULT_SERVER_CONTENT, type ServerFinderContent, type ProviderLogo } from "@/lib/servers/contentSchema";

export default function ServerFinder({ initialData, initialCategory = "all", initialError = "", guided = false, content = DEFAULT_SERVER_CONTENT, logos = [] }: { initialData: FinderResponse; initialCategory?: FinderFilters["category"]; initialError?: string; guided?: boolean; content?: ServerFinderContent; logos?: ProviderLogo[] }) {
  const [filters, setFilters] = useState(() => defaultFilters(initialCategory));
  const [draft, setDraft] = useState(() => defaultFilters(initialCategory));
  const [data, setData] = useState(initialData);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showGuide, setShowGuide] = useState(guided);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    function restore() {
      if (!active) return;
      if (window.location.hash === "#server-results") { setReady(true); return; }
      try {
        const state = decodeFinderState(window.location.hash);
        const next = state?.filters ?? defaultFilters(initialCategory);
        setFilters(next); setDraft(next); setQuery(next.q); setSelected(state?.ids ?? []);
      } catch { setNotices(["This shared search is invalid. Default filters are shown; reset or enter a new search."]); }
      setReady(true);
    }
    void Promise.resolve().then(restore);
    window.addEventListener("popstate", restore); window.addEventListener("hashchange", restore);
    const timer = window.setInterval(() => { if (!document.hidden) setRefresh((n) => n + 1); }, 60000);
    return () => { active = false; clearInterval(timer); window.removeEventListener("popstate", restore); window.removeEventListener("hashchange", restore); };
  }, [initialCategory]);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/servers/offers?filters=${encodeURIComponent(JSON.stringify(filters))}`, { signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load matching servers.");
        if (!controller.signal.aborted) setData(body);
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load matching servers."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [filters, ready, refresh]);

  function update(next: FinderFilters, ids = selected) {
    const parsed = finderSchema.safeParse(next);
    if (!parsed.success) { setError(parsed.error.issues.map((issue) => issue.message).join(" ")); return false; }
    setError(""); setFilters(parsed.data); setDraft(parsed.data); setSelected(ids);
    window.history.pushState(null, "", `${window.location.pathname}${encodeFinderState(parsed.data, ids)}`);
    return true;
  }
  function search(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseServerSearch(query, data.facets);
    setNotices(parsed.notices);
    update({ ...filters, ...parsed.patch, q: parsed.text, page: 1 });
  }
  function toggle(id: number) {
    const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
    if (next.length > 4) { setNotices(["Compare up to four offers at a time. Remove one to add another."]); return; }
    setSelected(next); window.history.replaceState(null, "", `${window.location.pathname}${encodeFinderState(filters, next)}`);
  }
  async function copySearch() {
    const url = `${window.location.origin}${window.location.pathname}${encodeFinderState(filters, selected)}`;
    window.history.replaceState(null, "", `${window.location.pathname}${encodeFinderState(filters, selected)}`);
    try { await navigator.clipboard.writeText(url); setNotices(["Search link copied. It will load the latest published catalog observations."]); }
    catch { setNotices(["Your search is saved in the address bar. Copy that URL to share it."]); }
  }
  function switchCategory(category: FinderFilters["category"]) {
    update({ ...filters, category, minVram: 0, minGpuCount: 0, gpuModel: "", page: 1 });
  }
  const chips: { label: string; clear: Partial<FinderFilters> }[] = [];
  if (filters.q) chips.push({ label: `Keywords: ${filters.q}`, clear: { q: "" } });
  if (filters.budget) chips.push({ label: `${filters.currency} ≤ ${filters.budget} / ${filters.budgetBasis}`, clear: { budget: "" } });
  if (filters.currency && !filters.budget) chips.push({ label: filters.currency, clear: { currency: "" } });
  if (filters.region) chips.push({ label: filters.region === "@europe" ? "Europe" : filters.region, clear: { region: "" } });
  if (filters.provider) chips.push({ label: data.facets.providers.find((p) => p.value === filters.provider)?.label ?? filters.provider, clear: { provider: "" } });
  for (const [key, label] of [["minCpu", "vCPU"], ["minRam", "GB RAM"], ["minStorage", "GB storage"], ["minVram", "GB VRAM / GPU"], ["minGpuCount", "GPUs"]] as const) if (filters[key]) chips.push({ label: `≥ ${filters[key]} ${label}`, clear: { [key]: 0 } });
  for (const [key, label] of [["management", "Management"], ["architecture", "Architecture"], ["storageType", "Storage"], ["cpuAllocation", "CPU"]] as const) if (filters[key] !== "any") chips.push({ label: `${label}: ${filters[key].replaceAll("_", " ")}`, clear: { [key]: "any" } });
  if (filters.gpuModel) chips.push({ label: filters.gpuModel, clear: { gpuModel: "" } });
  if (filters.availableOnly) chips.push({ label: "Observed available", clear: { availableOnly: false } });
  if (filters.includeStale) chips.push({ label: "Includes stale prices", clear: { includeStale: false } });
  if (filters.allowInterruptible) chips.push({ label: "Interruptions allowed", clear: { allowInterruptible: false } });

  return <div>
    <section className="sf-hero">
      <h1>{initialCategory === "gpu" ? "Find your next GPU server." : initialCategory === "vps" ? "Find your next VPS." : content.hero_title}</h1>
      <p className="sf-hero-copy">{content.hero_description}</p>
      <form onSubmit={search} className="sf-search-form" role="search" aria-label="Search servers">
        <Search size={22} aria-hidden="true" />
        <label htmlFor="server-search" className="sr-only">Describe the server you need</label>
        <input id="server-search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={200} placeholder="Try VPS under $20/month or a GPU with 24 GB VRAM" />
        <button type="submit" disabled={!ready} className="sf-button sf-button-primary">Search <ArrowRight size={17} aria-hidden="true" /></button>
      </form>
      <div className="sf-mode" aria-label="Server category">{([['all', 'All servers'], ['vps', 'VPS'], ['gpu', 'GPU']] as const).map(([key, label]) => <button type="button" key={key} aria-pressed={filters.category === key} onClick={() => switchCategory(key)} className={filters.category === key ? "sf-mode-active" : ""}>{label}</button>)}</div>
      <button type="button" className="sf-button sf-button-light sf-guide-cta" onClick={() => setShowGuide(true)}>Help me choose <ArrowRight size={16} aria-hidden="true" /></button>
    </section>

    <section id="server-results" className="sf-workspace">
      <div className="sf-results-top">
        <div><p aria-live="polite" className="sf-result-count">{loading ? "Checking prices…" : `${data.total} matching ${data.total === 1 ? "plan" : "plans"}`}</p></div>
        <div className="sf-result-tools"><ServerSelect label="Sort results" value={filters.sort} onChange={(value) => update({ ...filters, sort: value as FinderFilters["sort"], page: 1 })} options={[{ value: "match", label: "Recommended order" }, { value: "cost", label: "Lowest estimate" }, { value: "recent", label: "Recently checked" }]} /><button type="button" className="sf-button sf-button-light" aria-expanded={showFilters} aria-controls="server-filter-panel" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16} aria-hidden="true" />{showFilters ? "Close filters" : "Filters"}{chips.length > 0 && <span className="sf-filter-count">{chips.length}</span>}</button></div>
      </div>
      <div className="sf-workspace-grid"><aside id="server-filter-panel" aria-label="Server requirements" className={`sf-filters ${showFilters ? "sf-filters-open" : ""}`}><form onSubmit={(event) => { event.preventDefault(); if (update({ ...draft, page: 1 })) setShowFilters(false); }}><div className="sf-filter-heading"><h3>Requirements</h3><button type="button" onClick={() => { const next = defaultFilters(filters.category); setQuery(""); setNotices([]); update(next); }} className="sf-text-link">Reset</button></div><div className="sf-filter-stack"><div className="sf-budget-box"><label className="sf-field"><span className="sf-label">Budget ceiling</span><input className="sf-input" inputMode="decimal" value={draft.budget} onChange={(e) => setDraft({ ...draft, budget: e.target.value })} placeholder="No limit" maxLength={20} /></label><ServerSelect label="Budget basis" value={draft.budgetBasis} onChange={(v) => setDraft({ ...draft, budgetBasis: v as "month" | "hour" })} options={[{ value: "month", label: "Monthly estimate" }, { value: "hour", label: "Hourly compute only" }]} /><p className="sf-help">Choose a currency below. Hourly budgets exclude extras. Partial prices cannot qualify as confirmed under budget.</p></div><details className="sf-advanced"><summary>Hardware, location & management</summary><div className="sf-hardware-fields"><HardwareFilters value={draft} onChange={setDraft} facets={data.facets} /></div></details><details className="sf-advanced"><summary>Usage & additional services</summary><ScenarioControls value={draft} onChange={setDraft} currencies={data.facets.currencies} compact /></details></div><button type="submit" disabled={!ready || loading} className="sf-button sf-button-primary sf-apply">Apply requirements <ArrowRight size={15} aria-hidden="true" /></button></form></aside>
        <div className="sf-results">
          {chips.length > 0 && <div className="sf-applied" aria-label="Applied requirements">{chips.map((chip) => <button type="button" key={chip.label} onClick={() => { if ("q" in chip.clear) setQuery(""); update({ ...filters, ...chip.clear, page: 1 }); }}>{chip.label}<X size={12} aria-hidden="true" /><span className="sr-only">Remove filter</span></button>)}</div>}
          {notices.length > 0 && <div role="status" className="sf-notice">{notices.map((notice) => <p key={notice}>{notice}</p>)}</div>}
          {error ? <div role="alert" className="sf-empty"><h3>We couldn’t check the catalog.</h3><p>{error}</p><button type="button" onClick={() => setRefresh((n) => n + 1)} className="sf-button sf-button-light">Try again</button></div> : loading ? <div role="status" className="sf-loading">Checking published offers and recalculating costs…</div> : data.results.length ? <><div className="sf-comparison-note"><span>Prices are estimates, with original currencies preserved.</span><button type="button" onClick={() => void copySearch()} className="sf-text-link">Share search ↗</button></div><div className="sf-offer-list">{data.results.map((match) => <ServerOfferCard key={`${match.offer.id}-${match.offer.observation_id}`} match={match} selected={selected.includes(match.offer.id)} onSelect={() => toggle(match.offer.id)} comparisonFull={selected.length === 4} />)}</div><div className="sf-pagination"><button type="button" className="sf-button sf-button-light" disabled={filters.page === 1} onClick={() => update({ ...filters, page: filters.page - 1 })}>Previous</button><span>Page {filters.page} of {Math.max(1, Math.ceil(data.total / data.pageSize))}</span><button type="button" className="sf-button sf-button-light" disabled={filters.page * data.pageSize >= data.total} onClick={() => update({ ...filters, page: filters.page + 1 })}>Next</button></div></> : <div className="sf-empty"><span className="sf-empty-icon"><Search size={28} aria-hidden="true" /></span><h3>{data.availableCount ? "No offers meet these requirements." : "Plans are on their way."}</h3><p>{data.availableCount ? "Keep your requirements, or explicitly adjust a filter below. We won't raise your budget or substitute interruptible capacity automatically." : "We’re preparing the provider list. Check back soon for verified VPS and GPU plans."}</p>{data.availableCount > 0 && <ul className="sf-exclusions">{data.excluded.slice(0, 4).map((item) => <li key={item.reason}><span>{item.reason}</span><span>{item.count} excluded</span></li>)}</ul>}<div className="sf-empty-actions">{filters.budget && <button type="button" onClick={() => update({ ...filters, budget: "", page: 1 })} className="sf-button sf-button-light">Remove budget limit</button>}{filters.page > 1 && <button type="button" onClick={() => update({ ...filters, page: 1 })} className="sf-button sf-button-light">Return to first page</button>}<button type="button" onClick={() => { setQuery(""); update(defaultFilters(filters.category)); }} className="sf-button sf-button-light">Reset requirements</button><Link href="/servers/methodology" className="sf-text-link">How comparisons work ↗</Link></div></div>}
          <p className="sf-disclosure">We may earn a commission when you visit a provider through our links. Coverage is limited to our listed partners. Commission does not affect matching or sorting. <Link href="/servers/methodology">Read our methodology.</Link></p>
        </div></div>
    </section>
    {selected.length > 0 && <div className="sf-shortlist" aria-label="Comparison shortlist"><div><GitCompareArrows size={19} aria-hidden="true" /><strong>{selected.length} / 4 selected</strong><span>{selected.length < 2 ? "Choose one more to compare" : "Same usage. Clearer trade-offs."}</span></div><div className="sf-shortlist-items">{selected.map((id) => <button type="button" key={id} onClick={() => toggle(id)} aria-label={`Remove offer ${id} from comparison`}>{data.results.find((m) => m.offer.id === id)?.offer.plan.name ?? `Offer ${id}`}<X size={12} aria-hidden="true" /></button>)}</div><div><button type="button" onClick={() => { setSelected([]); window.history.replaceState(null, "", `${window.location.pathname}${encodeFinderState(filters)}`); }} className="sf-text-link">Clear</button>{selected.length >= 2 ? <Link href={`/servers/compare${encodeFinderState(filters, selected)}`} className="sf-button sf-button-primary">Compare offers <ArrowRight size={15} aria-hidden="true" /></Link> : <button type="button" disabled className="sf-button sf-button-primary">Compare offers</button>}</div></div>}
    {showGuide && <ServerGuide filters={filters} facets={data.facets} onClose={() => setShowGuide(false)} onApply={(next, explanation) => { setNotices([explanation]); if (update(next)) { setShowGuide(false); setQuery(""); document.getElementById("server-results")?.scrollIntoView({ behavior: "instant", block: "start" }); } }} />}
    <ServerExtras content={content} logos={logos} />
    <noscript><p className="sf-notice">Interactive filtering and comparisons require JavaScript. Published plan details and pricing sources are linked above.</p></noscript>
  </div>;
}
