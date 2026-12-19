"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, GitCompareArrows, X } from "lucide-react";
import { decodeFinderState, defaultFilters, encodeFinderState, finderSchema, type FinderFilters, type Match } from "@/lib/servers/finder";
import { ScenarioControls } from "@/components/servers/ServerControls";
import { BillingBreakdown, showMoney, verifiedDate } from "@/components/servers/ServerOfferCard";

type Comparison = { results: Match[]; missing: number[]; generatedAt: string };
export default function ServerComparison() {
  const [ids, setIds] = useState<number[]>([]);
  const [filters, setFilters] = useState<FinderFilters>(() => defaultFilters());
  const [draft, setDraft] = useState<FinderFilters>(() => defaultFilters());
  const [data, setData] = useState<Comparison | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [different, setDifferent] = useState(false);
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    function restore() {
      if (!active) return;
      try {
        const saved = decodeFinderState(window.location.hash);
        setIds(saved?.ids ?? []); setFilters(saved?.filters ?? defaultFilters()); setDraft(saved?.filters ?? defaultFilters()); setReady(true);
      } catch { setError("This comparison link is invalid. Return to the finder to select offers."); setReady(true); }
    }
    void Promise.resolve().then(restore);
    window.addEventListener("popstate", restore); window.addEventListener("hashchange", restore);
    const timer = setInterval(() => { if (!document.hidden) setRefresh((n) => n + 1); }, 60000);
    return () => { active = false; clearInterval(timer); window.removeEventListener("popstate", restore); window.removeEventListener("hashchange", restore); };
  }, []);
  useEffect(() => {
    if (!ready || !ids.length) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch("/api/servers/compare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, filters }), signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not compare these offers.");
        if (!controller.signal.aborted) setData(body);
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not compare these offers."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [ids, filters, ready, refresh]);
  const results = ids.length ? data?.results ?? [] : [];
  function apply(event: React.FormEvent) {
    event.preventDefault();
    const parsed = finderSchema.safeParse(draft);
    if (!parsed.success) { setError(parsed.error.issues.map((issue) => issue.message).join(" ")); return; }
    setFilters(parsed.data); window.history.pushState(null, "", `/servers/compare${encodeFinderState(parsed.data, ids)}`);
  }
  function remove(id: number) {
    const next = ids.filter((item) => item !== id);
    setIds(next); setData(null); window.history.replaceState(null, "", `/servers/compare${encodeFinderState(filters, next)}`);
  }
  async function share() {
    const url = `${window.location.origin}/servers/compare${encodeFinderState(filters, ids)}`;
    try { await navigator.clipboard.writeText(url); setNotice("Comparison link copied. It will use current catalog prices when opened."); }
    catch { setNotice("Copy the URL in the address bar to share this comparison."); }
  }
  const rows: { label: string; value: (match: Match) => string }[] = [
    { label: "Monthly estimate · setup included once", value: (m) => showMoney(m.estimate.monthly, m.estimate.currency) },
    { label: "Recurring monthly equivalent · no setup", value: (m) => showMoney(m.estimate.recurring, m.estimate.currency) },
    { label: "Billing information", value: (m) => m.estimate.complete ? "Complete for selected scenario" : "Partial / cannot confirm total" },
    { label: "Hourly compute · extras excluded", value: (m) => m.estimate.hourlyCompute === null ? "Fixed monthly billing" : showMoney(m.estimate.hourlyCompute, m.estimate.currency) },
    { label: "Upfront payment estimate", value: (m) => showMoney(m.estimate.upfront, m.estimate.currency) },
    { label: "Commitment", value: (m) => m.offer.pricing.commitment_months ? `${m.offer.pricing.commitment_months} months` : "None recorded · check provider" },
    { label: "Renewal base rate", value: (m) => m.offer.pricing.renewal_amount === null ? "Unknown" : `${showMoney(m.offer.pricing.renewal_amount, m.estimate.currency)} / ${m.offer.pricing.billing_unit} / ${m.offer.pricing.price_scope}` },
    { label: "Tax basis", value: (m) => m.offer.pricing.tax_basis },
    { label: "Region", value: (m) => `${m.offer.region}${m.offer.country_code ? ` · ${m.offer.country_code}` : ""}` },
    { label: "Server category", value: (m) => m.offer.plan.category.toUpperCase() },
    { label: "vCPU", value: (m) => String(m.offer.plan.vcpu ?? "Unknown") },
    { label: "System RAM", value: (m) => m.offer.plan.ram_gb === null ? "Unknown" : `${m.offer.plan.ram_gb} GB` },
    { label: "Included storage", value: (m) => `${m.offer.plan.storage_gb ?? "Unknown"} GB · ${m.offer.plan.storage_type}` },
    { label: "CPU architecture / allocation", value: (m) => `${m.offer.plan.architecture} / ${m.offer.plan.cpu_allocation}` },
    { label: "GPU model", value: (m) => m.offer.plan.category === "vps" ? "Not a GPU plan" : m.offer.plan.gpu_model ?? "Unknown" },
    { label: "GPU count", value: (m) => m.offer.plan.category === "vps" ? "Not applicable" : String(m.offer.plan.gpu_count ?? "Unknown") },
    { label: "VRAM per GPU · not pooled", value: (m) => m.offer.plan.category === "vps" ? "Not applicable" : `${m.offer.plan.vram_gb ?? "Unknown"} GB` },
    { label: "Management", value: (m) => m.offer.plan.management.replaceAll("_", " ") },
    { label: "Rental type", value: (m) => m.offer.rental_type.replaceAll("_", " ") },
    { label: "Observed availability", value: (m) => m.availability === "available" ? "Observed available in last 15 min" : "Unknown · check capacity" },
    { label: "Price verification", value: (m) => `${verifiedDate(m.offer.verified_at)} UTC · ${m.freshness}` },
  ];
  return <div className="sf-compare-page"><Link className="sf-back-link" href={`/servers${encodeFinderState(filters, ids)}`}><ArrowLeft size={15} aria-hidden="true" /> Back to the finder</Link><header className="sf-page-heading"><p className="sf-eyebrow">Your shortlist, side by side</p><h1>Compare the details.<br /><em>Choose with context.</em></h1><p>One usage scenario for every offer. No invented benchmarks or cross-currency winners.</p></header>
    {ready && ids.length > 0 && <form onSubmit={apply} className="sf-compare-scenario"><h2>Use the same assumptions</h2><ScenarioControls value={draft} onChange={setDraft} currencies={[...new Set(results.map((m) => m.estimate.currency))]} /><div className="sf-compare-actions"><p className="sf-help">Changing the currency does not convert provider prices. Each estimate keeps its original currency.</p><button type="submit" className="sf-button sf-button-primary" disabled={loading}>Recalculate comparison</button></div></form>}
    {error && <div role="alert" className="sf-notice">{error}<button type="button" className="sf-text-link" onClick={() => setRefresh((n) => n + 1)}>Retry</button></div>}
    {notice && <p role="status" className="sf-notice">{notice}</p>}
    {loading ? <p role="status" className="sf-loading">Rechecking offer publication, prices, and costs…</p> : !error && ready && !ids.length ? <div className="sf-empty"><GitCompareArrows size={32} aria-hidden="true" /><h2>Select two to four offers.</h2><p>Add offers to your shortlist in the finder, then compare hardware, billing terms, and estimated costs here.</p><Link href="/servers" className="sf-button sf-button-primary">Browse servers</Link></div> : !error && data && <>
      {data.missing.length > 0 && <p role="status" className="sf-notice">{data.missing.length} selected {data.missing.length === 1 ? "offer is" : "offers are"} no longer eligible for display. They may have been withdrawn, unpublished, or had their prices expire. <button type="button" className="sf-text-link" onClick={() => { const next = ids.filter((id) => !data.missing.includes(id)); setIds(next); window.history.replaceState(null, "", `/servers/compare${encodeFinderState(filters, next)}`); }}>Remove unavailable selections</button></p>}
      {results.length > 0 && <><div className="sf-compare-toolbar"><label className="sf-check"><input type="checkbox" checked={different} onChange={(event) => setDifferent(event.target.checked)} /><span>Show differences only</span></label><button type="button" className="sf-text-link" onClick={() => void share()}>Share comparison ↗</button></div>{results.length < 2 && <p className="sf-help">Only one eligible offer remains. Add another in the finder for a side-by-side comparison.</p>}<div className="sf-matrix-scroll" role="region" aria-label="Server comparison table" tabIndex={0}><table className="sf-matrix"><caption className="sr-only">Server offers compared with {filters.hours} billable hours, {filters.extraStorageGb} GB extra storage, and {filters.transferGb} GB monthly transfer</caption><thead><tr><th scope="col">The details that matter</th>{results.map((m) => <th scope="col" key={m.offer.id}><div><span className="sf-eyebrow">{m.offer.provider.name}</span><button type="button" aria-label={`Remove ${m.offer.plan.name} ${m.offer.region}`} onClick={() => remove(m.offer.id)}><X size={15} aria-hidden="true" /></button></div><Link href={`/servers/plans/${m.offer.provider.slug}/${m.offer.plan.slug}`}>{m.offer.plan.name}</Link><p>{m.offer.region}</p><a href={`/servers/go/${m.offer.id}`} target="_blank" rel="sponsored noopener noreferrer" className="sf-button sf-button-primary">Visit provider <ArrowUpRight size={13} aria-hidden="true" /></a></th>)}</tr></thead><tbody>{rows.filter((row) => !different || new Set(results.map(row.value)).size > 1).map((row) => <tr key={row.label}><th scope="row">{row.label}</th>{results.map((m) => <td key={m.offer.id}>{row.value(m)}</td>)}</tr>)}</tbody></table></div>{different && rows.every((row) => new Set(results.map(row.value)).size === 1) && <p className="sf-notice">The displayed comparison fields are identical. Turn off “differences only” to see all specifications.</p>}<div className="sf-compare-breakdowns">{results.map((match) => <section key={match.offer.id}><h2>{match.offer.provider.name} / {match.offer.plan.name}</h2><BillingBreakdown match={match} />{match.cautions.length > 0 && <ul className="sf-cautions">{match.cautions.map((caution) => <li key={caution}>{caution}</li>)}</ul>}</section>)}</div></>}
    </>}
    <p className="sf-disclosure">Estimates use the currently published catalog observations and your selected scenario. Taxes, commitments, and unmodeled charges can change checkout totals. We may earn commissions through provider links. <Link href="/servers/methodology">How we compare.</Link></p>
  </div>;
}
