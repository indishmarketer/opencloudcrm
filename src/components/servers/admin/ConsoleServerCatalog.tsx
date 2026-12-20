"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import BrandSelect from "@/components/BrandSelect";
import ConsoleModal from "@/components/ConsoleModal";
import ServerCatalogEditor, { type CatalogRow } from "@/components/servers/admin/ServerCatalogEditor";
import { priceFreshness, type Catalog, type ServerEntity, type Provider, type Plan, type Offer } from "@/lib/servers/schemas";

const sections: { value: ServerEntity; label: string; singular: string }[] = [
  { value: "providers", label: "Providers", singular: "provider" },
  { value: "plans", label: "Products", singular: "product" },
  { value: "offers", label: "Regional offers", singular: "offer" },
];
const empty: Catalog = { providers: [], plans: [], offers: [] };
const actionClass = "rounded-lg border border-line px-3 py-2 text-xs font-medium hover:border-accent focus-visible:outline-2 focus-visible:outline-accent";
function date(value: string | null) { return value ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST" : "Not verified"; }

type History = {
  recordKey: string; name: string; loading: boolean; error: string;
  events: { id: string; actor_email: string; action: string; created_at: string; before_data: unknown; after_data: unknown }[];
  prices: { id: string; pricing: Offer["pricing"]; source_url: string | null; verified_at: string | null; verification_note: string; created_at: string }[];
};

export default function ConsoleServerCatalog() {
  const [catalog, setCatalog] = useState<Catalog>(empty);
  const [isOwner, setIsOwner] = useState(false);
  const [checkedAt, setCheckedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [tab, setTab] = useState<ServerEntity>("providers");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [editor, setEditor] = useState<{ entity: ServerEntity; row: CatalogRow | null; parentId?: number } | null>(null);
  const [history, setHistory] = useState<History | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/console/servers", { cache: "no-store", signal });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load the server catalog.");
      setCatalog({ providers: body.providers, plans: body.plans, offers: body.offers }); setIsOwner(body.isOwner); setCheckedAt(Date.now());
      return true;
    } catch (failure) {
      if (signal?.aborted) return false;
      setError(failure instanceof Error ? failure.message : "Could not load the server catalog."); return false;
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);

  async function showHistory(entity: ServerEntity, row: CatalogRow) {
    const recordKey = `${entity}-${row.id}`;
    setHistory({ recordKey, name: row.name, loading: true, error: "", events: [], prices: [] });
    try {
      const response = await fetch(`/api/console/servers/${entity}/${row.id}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load history.");
      setHistory((current) => current?.recordKey === recordKey ? { ...current, loading: false, events: body.events, prices: body.prices } : current);
    } catch (failure) { setHistory((current) => current?.recordKey === recordKey ? { ...current, loading: false, error: failure instanceof Error ? failure.message : "Could not load history." } : current); }
  }

  const active = sections.find((section) => section.value === tab)!;
  const rows = catalog[tab].filter((row) => (status === "all" || row.status === status) &&
    [row.name, "provider_name" in row ? row.provider_name : "", "plan_name" in row ? row.plan_name : "", "region" in row ? row.region : "", "category" in row ? row.category : ""].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
  const canAdd = tab === "providers" || (tab === "plans" ? catalog.providers.length > 0 : catalog.plans.length > 0);
  const draftProducts = catalog.plans.filter((plan) => plan.status === "draft").length;

  function open(entity: ServerEntity, row: CatalogRow | null = null, parentId?: number) { setNotice(""); setEditor({ entity, row, parentId }); }

  return <div className="space-y-7">
    <details className="rounded-xl border border-line p-4" onToggle={(e) => { const open=e.currentTarget.open; setAdvanced(open); if(!open && tab==='offers') setTab('providers'); }}><summary className="cursor-pointer text-sm text-ink-soft">Advanced settings</summary><div className="mt-3 flex flex-wrap gap-3"><Link href="/console/servers/imports" className={actionClass}>Legacy pricing connections and logs</Link><Link href="/console/servers/content" className={actionClass}>Directory heading and FAQs</Link><Link href="/console/servers/search" className={actionClass}>AI search and limits</Link></div></details>
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">Server catalog</p><h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Your hosting directory</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">Open a provider to manage its products. Add descriptions, images, specifications and optional manual pricing. Save drafts until you are ready to publish.</p></div><button type="button" onClick={() => void load()} disabled={loading} className={actionClass}>{loading ? "Loading…" : "Reload catalog"}</button></header>

    <div className="grid gap-3 sm:grid-cols-3">{[
      { label: "Providers", value: catalog.providers.length, detail: "Your hosting and GPU partners" },
      { label: "Hosting products", value: catalog.plans.length, detail: "VPS, GPU and cloud applications" },
      { label: "Draft products", value: draftProducts, detail: "Not visible to visitors" },
    ].map((stat) => <div key={stat.label} className="rounded-2xl border border-line p-5"><p className="text-xs font-medium text-ink-soft">{stat.label}</p><p className="mt-2 font-display text-3xl font-semibold">{loading && !catalog.providers.length ? "—" : stat.value}</p><p className="mt-2 text-xs text-ink-soft">{stat.detail}</p></div>)}</div>

    <div className="rounded-2xl border border-line bg-paper-soft p-4 text-sm leading-relaxed text-ink-soft"><span className="font-semibold text-ink">Manual pricing and editorial content.</span> Published, approved products appear in the directory even without a price. Drafts remain private. Advanced integrations are optional.</div>
    {error && <div role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm text-red-700">{error}</div>}
    {notice && <p role="status" className="rounded-xl border border-line bg-paper-soft p-3 text-sm">{notice}</p>}

    <section className="rounded-2xl border border-line">
      <nav aria-label="Server catalog sections" className="flex gap-1 overflow-x-auto border-b border-line p-2">{sections.filter((section) => advanced || section.value !== "offers").map((section) => <button type="button" key={section.value} aria-current={tab === section.value ? "page" : undefined} onClick={() => { setTab(section.value); setQuery(""); setStatus("all"); }} className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium ${tab === section.value ? "bg-accent text-accent-on" : "text-ink-soft hover:bg-paper-soft"}`}>{section.label} <span className="ml-1 opacity-70">{catalog[section.value].length}</span></button>)}</nav>
      <div className="flex flex-wrap items-end gap-3 p-4 sm:p-5"><label className="min-w-44 flex-1 text-xs font-medium text-ink-soft">Search {active.label.toLowerCase()}<input value={query} onChange={(e) => setQuery(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" placeholder="Name, provider, region, or category" /></label><div role="group" aria-label="Filter by status" className="w-40"><p className="mb-1.5 text-xs font-medium text-ink-soft">Status</p><BrandSelect value={status} onChange={setStatus} options={[{ value: "all", label: "All statuses" }, { value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }]} /></div><button type="button" disabled={loading || !!error || !canAdd} onClick={() => open(tab)} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-on disabled:opacity-50">Add {active.singular}</button></div>

      {loading ? <p role="status" className="p-8 text-sm text-ink-soft">Loading your catalog…</p> : rows.length === 0 ? <div className="p-8 text-center"><h2 className="font-display text-lg font-semibold">{query || status !== "all" ? "No matching records" : `No ${active.label.toLowerCase()} yet`}</h2><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{query || status !== "all" ? "Try a different search or status." : tab === "providers" ? "Add your first provider. A name is enough to start a draft; referral details can wait." : !canAdd ? `Add a ${tab === "plans" ? "provider" : "plan"} first, then return here.` : tab === "plans" ? "Create a hosting product with descriptions, specifications and optional manual pricing." : "Add a region, billing rate, and official source. Unknown prices can stay blank in a draft."}</p></div> : <div className="divide-y divide-line">{rows.map((row) => <article key={row.id} className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words font-display font-semibold">{row.name}</h2><span className="rounded-full border border-line px-2 py-0.5 text-xs capitalize">{row.status}</span>{"category" in row && <span className="rounded-full bg-paper-soft px-2 py-0.5 text-xs uppercase">{row.category}</span>}</div>
          {tab === "providers" && <ProviderSummary provider={row as Provider} />}
          {tab === "plans" && <PlanSummary plan={row as Plan} catalog={catalog} />}
          {tab === "offers" && <OfferSummary offer={row as Offer} catalog={catalog} now={checkedAt} />}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2"><button type="button" onClick={() => open(tab, row)} className={actionClass}>Edit <span className="sr-only">{row.name}</span></button>{(tab === "providers" || (tab === "plans" && advanced)) && <button type="button" onClick={() => open(tab === "providers" ? "plans" : "offers", null, row.id)} className={actionClass}>Add {tab === "providers" ? "product" : "offer"}</button>}<button type="button" onClick={() => void showHistory(tab, row)} className={actionClass}>History <span className="sr-only">for {row.name}</span></button></div>
        {tab === "providers" && <section aria-label={`Plans for ${row.name}`} className="w-full basis-full rounded-xl border border-line bg-paper-soft p-4">
          <h3 className="text-sm font-semibold">Products from {row.name}</h3>
          {catalog.plans.some((plan) => plan.provider_id === row.id) ? <ul className="mt-3 divide-y divide-line">{catalog.plans.filter((plan) => plan.provider_id === row.id).map((plan) => <li key={plan.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div><button type="button" className="text-left text-sm font-semibold underline decoration-line underline-offset-4 hover:text-accent" onClick={() => open("plans", plan)}>{plan.name}</button><span className="ml-2 text-xs capitalize text-ink-soft">{plan.status} · {plan.category.toUpperCase()}</span><p className="mt-1 text-xs text-ink-soft">{plan.vcpu ?? "?"} vCPU · {plan.ram_gb ?? "?"} GB RAM · {plan.storage_gb ?? "?"} GB storage</p></div>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => open("plans", plan)} className={actionClass}>Edit <span className="sr-only">{plan.name}</span></button><button hidden={!advanced} type="button" onClick={() => open("offers", null, plan.id)} className={actionClass}>Advanced price offer <span className="sr-only">for {plan.name}</span></button><button type="button" onClick={() => void showHistory("plans", plan)} className={actionClass}>History <span className="sr-only">for {plan.name}</span></button></div>
          </li>)}</ul> : <p className="mt-2 text-sm text-ink-soft">No products yet. Use Add product to create one.</p>}
        </section>}
      </article>)}</div>}
      <p className="border-t border-line p-4 text-xs text-ink-soft">{rows.length} shown · Drafts may be incomplete. Archived records and their history are retained.{catalog[tab].length === 1000 ? " Showing the first 1,000 records in this section." : ""}</p>
    </section>

    {editor && <ServerCatalogEditor key={`${editor.entity}-${editor.row?.id ?? "new"}`} {...editor} catalog={catalog} isOwner={isOwner} onClose={() => setEditor(null)} onSaved={async () => { setEditor(null); setNotice("Saved successfully."); await load(); }} />}
    {history && <ConsoleModal title={`History: ${history.name}`} size="lg" onClose={() => setHistory(null)}><div className="mt-5 space-y-5">{history.loading && <p role="status">Loading history…</p>}{history.error && <p role="alert" className="text-sm text-red-700">{history.error}</p>}{history.prices.length > 0 && <section><h4 className="font-semibold">Price observations</h4><p className="mt-1 text-xs text-ink-soft">Latest 30 observations. Blank charges remain unknown.</p><div className="mt-3 space-y-3">{history.prices.map((price) => <div key={price.id} className="rounded-xl border border-line p-3 text-sm"><p className="font-medium">{price.pricing.amount ?? "Unknown"} {price.pricing.currency} / {price.pricing.billing_unit} · {price.pricing.price_scope === "gpu" ? "per GPU" : "whole instance"}</p><p className="mt-1 text-xs text-ink-soft">Recorded {date(price.created_at)} · {price.verified_at ? `Verified ${date(price.verified_at)}` : "Unverified"}</p>{price.source_url && <a href={price.source_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs underline">Pricing source</a>}{price.verification_note && <p className="mt-2 whitespace-pre-wrap text-xs">{price.verification_note}</p>}<details className="mt-2 text-xs"><summary className="cursor-pointer">Recorded billing details</summary><pre className="mt-2 overflow-x-auto rounded-lg bg-paper-soft p-3">{JSON.stringify(price.pricing, null, 2)}</pre></details></div>)}</div></section>}<section><h4 className="font-semibold">Activity</h4><div className="mt-3 space-y-2">{history.events.map((event) => <div key={event.id} className="rounded-xl bg-paper-soft p-3 text-sm"><p className="capitalize">{event.action}</p><p className="mt-1 break-all text-xs text-ink-soft">{event.actor_email} · {date(event.created_at)}</p></div>)}</div></section></div></ConsoleModal>}
  </div>;
}

function ProviderSummary({ provider }: { provider: Provider }) {
  return <><p className="mt-2 text-sm text-ink-soft">{provider.plan_count} plan{provider.plan_count === 1 ? "" : "s"} · {provider.affiliate_approved ? "Affiliate approved" : "Approval pending"}</p>{provider.url && <a href={provider.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-xs text-ink-soft underline">{provider.url}</a>}</>;
}

function PlanSummary({ plan, catalog }: { plan: Plan; catalog: Catalog }) {
  const parent = catalog.providers.find((p) => p.id === plan.provider_id);
  return <><p className="mt-2 text-sm text-ink-soft">{plan.provider_name} · {plan.vcpu ?? "?"} vCPU · {plan.ram_gb ?? "?"} GB RAM · {plan.storage_gb ?? "?"} GB storage{plan.category === "gpu" ? ` · ${plan.gpu_count ?? "?"} × ${plan.gpu_model || "Unknown GPU"} · ${plan.vram_gb ?? "?"} GB VRAM/card` : ""}</p><p className="mt-1 text-xs text-ink-soft">{plan.offer_count} regional offer{plan.offer_count === 1 ? "" : "s"}{parent?.status !== "published" && plan.status === "published" ? " · Hidden while provider is not published" : ""}</p></>;
}

function OfferSummary({ offer, catalog, now }: { offer: Offer; catalog: Catalog; now: number }) {
  const plan = catalog.plans.find((p) => p.id === offer.plan_id);
  const provider = catalog.providers.find((p) => p.id === plan?.provider_id);
  const freshness = priceFreshness(offer.verified_at, now, offer);
  return <><p className="mt-2 text-sm text-ink-soft">{offer.provider_name} / {offer.plan_name} · {offer.region}{offer.country_code ? ` (${offer.country_code})` : ""}</p><p className="mt-1 text-sm font-medium">{offer.pricing?.amount ?? "Price unknown"} {offer.pricing?.currency} / {offer.pricing?.billing_unit} · {offer.pricing?.price_scope === "gpu" ? "per GPU" : "whole instance"} · {offer.pricing?.completeness === "complete" ? "Billing recorded" : "Partial billing"}</p><p className="mt-2 text-xs text-ink-soft"><span className="capitalize">{freshness}</span> price · {date(offer.verified_at)} · Stock: {offer.availability}{offer.availability_checked_at ? ` (observed ${date(offer.availability_checked_at)})` : ""}</p>{offer.status === "published" && (plan?.status !== "published" || provider?.status !== "published" || freshness !== "fresh") && <p className="mt-1 text-xs text-ink-soft">Not ready for live matching: parent publication or price verification needs attention.</p>}</>;
}
