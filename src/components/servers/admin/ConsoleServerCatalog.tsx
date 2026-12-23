"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import BrandSelect from "@/components/BrandSelect";
import ConsoleModal from "@/components/ConsoleModal";
import ServerAdminNav from "@/components/servers/admin/ServerAdminNav";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  GripVertical,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { formatMoney } from "@/lib/servers/pricing";
import { specificPlanBadge } from "@/lib/servers/alternatives";
import {
  comparePlansLowToHigh,
  computeCatalogKpis,
  evaluatePlanHealth,
  providerSummaryStats,
} from "@/lib/servers/adminHealth";
import type { Catalog, Plan } from "@/lib/servers/schemas";

const SORT_PROVIDERS = [
  { value: "updated", label: "Sort: Recently updated" },
  { value: "name", label: "Sort: Name (A-Z)" },
  { value: "plans", label: "Sort: Plan count" },
];

const SORT_PLANS = [
  { value: "price_asc", label: "Sort: Price Low -> High" },
  { value: "ram_asc", label: "Sort: RAM Low -> High" },
  { value: "custom", label: "Sort: Custom order" },
];

function formatMonthYear(ms: number | null): string {
  if (!ms) return "Not verified";
  return new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function statusPillClass(status: string): string {
  if (status === "published") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "archived") return "bg-neutral-100 text-neutral-600 border-neutral-200";
  return "bg-amber-50 text-amber-800 border-amber-200";
}

function compactDomain(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "No link set";
  try {
    const u = new URL(rawUrl);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname}${u.search}`.slice(0, 46);
  } catch {
    return rawUrl.slice(0, 46);
  }
}

export default function ConsoleServerCatalog() {
  const [catalog, setCatalog] = useState<Catalog>({ providers: [], plans: [], offers: [] });
  const [selected, setSelected] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft" | "archived">("all");
  const [providerSort, setProviderSort] = useState<"updated" | "name" | "plans">("updated");

  const [planQuery, setPlanQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [planSort, setPlanSort] = useState<"price_asc" | "ram_asc" | "custom">("price_asc");
  const [busyPlanId, setBusyPlanId] = useState<number | null>(null);
  const [copiedAffiliate, setCopiedAffiliate] = useState(false);

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyingAll, setVerifyingAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dragPlanId, setDragPlanId] = useState<number | null>(null);

  const loadCatalog = useCallback(async (signal?: AbortSignal) => {
    const r = await fetch("/api/console/servers", { cache: "no-store", signal });
    const b = await r.json();
    if (!r.ok) throw Error(b.error || "Failed to load catalog.");
    setCatalog(b);
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const pid = Number(sp.get("provider"));

    const controller = new AbortController();
    fetch("/api/console/servers", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error || "Failed to load catalog.");
        return b as Catalog;
      })
      .then((b) => {
        setCatalog(b);
        if (Number.isInteger(pid) && pid > 0) setSelected(pid);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load catalog.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const kpis = useMemo(() => computeCatalogKpis(catalog), [catalog]);

  const provider = useMemo(
    () => catalog.providers.find((p) => p.id === selected) ?? null,
    [catalog.providers, selected],
  );

  const providerCards = useMemo(() => {
    const lower = q.trim().toLowerCase();
    const rows = catalog.providers
      .filter((p) => {
        if (statusFilter !== "all" && p.status !== statusFilter) return false;
        if (lower && !p.name.toLowerCase().includes(lower) && !p.slug.toLowerCase().includes(lower)) return false;
        return true;
      })
      .map((p) => ({
        provider: p,
        stats: providerSummaryStats(p, catalog.plans),
        updatedMs: p.updated_at ? Date.parse(p.updated_at) : 0,
      }));

    rows.sort((a, b) => {
      if (providerSort === "name") return a.provider.name.localeCompare(b.provider.name);
      if (providerSort === "plans") return b.stats.totalPlans - a.stats.totalPlans || a.provider.name.localeCompare(b.provider.name);
      return b.updatedMs - a.updatedMs || a.provider.name.localeCompare(b.provider.name);
    });
    return rows;
  }, [catalog.providers, catalog.plans, q, statusFilter, providerSort]);

  const providerPlans = useMemo(() => {
    if (!provider) return [];
    return catalog.plans.filter((p) => p.provider_id === provider.id);
  }, [catalog.plans, provider]);

  const providerPlanStats = useMemo(() => {
    if (!provider) return null;
    return providerSummaryStats(provider, catalog.plans);
  }, [provider, catalog.plans]);

  const filteredProviderPlans = useMemo(() => {
    const lower = planQuery.trim().toLowerCase();
    const rows = providerPlans.filter((plan) => {
      if (lower && !plan.name.toLowerCase().includes(lower) && !plan.slug.toLowerCase().includes(lower)) return false;
      const health = evaluatePlanHealth(plan);
      if (planFilter === "attention") return !health.healthy;
      if (planFilter === "unmanaged_vps") return plan.category === "vps" && plan.management !== "managed";
      if (planFilter === "managed_vps") return plan.category === "vps" && plan.management === "managed";
      if (planFilter === "gpu") return plan.category === "gpu";
      if (planFilter === "cloud") return plan.category === "cloud";
      return true;
    });

    const sorted = [...rows];
    if (planSort === "ram_asc") {
      sorted.sort((a, b) => (a.ram_gb ?? 99999) - (b.ram_gb ?? 99999) || comparePlansLowToHigh(a, b));
    } else if (planSort === "custom") {
      sorted.sort((a, b) => {
        const ao = typeof a.content?.sort_order === "number" ? a.content.sort_order : 99999;
        const bo = typeof b.content?.sort_order === "number" ? b.content.sort_order : 99999;
        return ao - bo || comparePlansLowToHigh(a, b);
      });
    } else {
      sorted.sort(comparePlansLowToHigh);
    }
    return sorted;
  }, [providerPlans, planQuery, planFilter, planSort]);

  const planFilterCounts = useMemo(() => {
    const all = providerPlans.length;
    const unmanagedVps = providerPlans.filter((p) => p.category === "vps" && p.management !== "managed").length;
    const managedVps = providerPlans.filter((p) => p.category === "vps" && p.management === "managed").length;
    const gpu = providerPlans.filter((p) => p.category === "gpu").length;
    const cloud = providerPlans.filter((p) => p.category === "cloud").length;
    const attention = providerPlans.filter((p) => !evaluatePlanHealth(p).healthy).length;
    return { all, unmanagedVps, managedVps, gpu, cloud, attention };
  }, [providerPlans]);

  const verifiablePlans = useMemo(
    () =>
      providerPlans.filter(
        (p) => p.content?.manual_price?.amount != null && Boolean(p.content?.manual_price?.source_url),
      ),
    [providerPlans],
  );

  function selectProvider(id: number | null) {
    setSelected(id);
    setPlanQuery("");
    setPlanFilter("all");
    setNotice("");
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("provider", String(id));
    else url.searchParams.delete("provider");
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  async function togglePlanStatus(plan: Plan) {
    if (busyPlanId !== null) return;
    const nextStatus = plan.status === "published" ? "draft" : "published";
    setBusyPlanId(plan.id);
    setError("");
    setNotice("");
    try {
      const r = await fetch(`/api/console/servers/plans/${plan.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_id: plan.provider_id,
          name: plan.name,
          slug: plan.slug,
          url: plan.url ?? null,
          search_keywords: plan.search_keywords ?? [],
          category: plan.category,
          description: plan.description ?? "",
          content: plan.content,
          vcpu: plan.vcpu,
          ram_gb: plan.ram_gb,
          storage_gb: plan.storage_gb,
          storage_type: plan.storage_type,
          architecture: plan.architecture,
          cpu_allocation: plan.cpu_allocation,
          management: plan.management,
          gpu_model: plan.gpu_model,
          gpu_count: plan.gpu_count,
          vram_gb: plan.vram_gb,
          status: nextStatus,
          version: plan.version,
        }),
      });
      const b = await r.json();
      if (!r.ok) throw Error(b.error || "Could not update status.");
      await loadCatalog();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update status.");
    } finally {
      setBusyPlanId(null);
    }
  }

  async function saveCustomOrder(reordered: Plan[]) {
    setError("");
    setNotice("");
    try {
      for (let i = 0; i < reordered.length; i++) {
        const plan = reordered[i];
        if (plan.content?.sort_order === i) continue;
        const r = await fetch(`/api/console/servers/plans/${plan.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider_id: plan.provider_id,
            name: plan.name,
            slug: plan.slug,
            url: plan.url ?? null,
            search_keywords: plan.search_keywords ?? [],
            category: plan.category,
            description: plan.description ?? "",
            content: { ...plan.content, sort_order: i },
            vcpu: plan.vcpu,
            ram_gb: plan.ram_gb,
            storage_gb: plan.storage_gb,
            storage_type: plan.storage_type,
            architecture: plan.architecture,
            cpu_allocation: plan.cpu_allocation,
            management: plan.management,
            gpu_model: plan.gpu_model,
            gpu_count: plan.gpu_count,
            vram_gb: plan.vram_gb,
            status: plan.status,
            version: plan.version,
          }),
        });
        if (!r.ok) {
          const b = await r.json().catch(() => ({}));
          throw Error(b.error || "Could not save sort order.");
        }
      }
      setPlanSort("custom");
      await loadCatalog();
      setNotice("Saved custom sort order.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save sort order.");
      await loadCatalog().catch(() => {});
    }
  }

  async function verifyAllPricesConfirmed() {
    setVerifyingAll(true);
    setError("");
    setNotice("");
    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    try {
      for (const plan of verifiablePlans) {
        const mp = plan.content?.manual_price;
        if (!mp || mp.amount === null || !mp.source_url) continue;
        const r = await fetch(`/api/console/servers/plans/${plan.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider_id: plan.provider_id,
            name: plan.name,
            slug: plan.slug,
            url: plan.url ?? null,
            search_keywords: plan.search_keywords ?? [],
            category: plan.category,
            description: plan.description ?? "",
            content: { ...plan.content, manual_price: { ...mp, checked_at: nowIso } },
            vcpu: plan.vcpu,
            ram_gb: plan.ram_gb,
            storage_gb: plan.storage_gb,
            storage_type: plan.storage_type,
            architecture: plan.architecture,
            cpu_allocation: plan.cpu_allocation,
            management: plan.management,
            gpu_model: plan.gpu_model,
            gpu_count: plan.gpu_count,
            vram_gb: plan.vram_gb,
            status: plan.status,
            version: plan.version,
          }),
        });
        if (!r.ok) {
          const b = await r.json().catch(() => ({}));
          throw Error(b.error || `Failed while verifying ${plan.name}.`);
        }
        updatedCount++;
      }
      setVerifyOpen(false);
      await loadCatalog();
      setNotice(`Verified pricing timestamps for ${updatedCount} plan${updatedCount === 1 ? "" : "s"}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify prices.");
    } finally {
      setVerifyingAll(false);
    }
  }

  async function copyAffiliate(url: string | null) {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedAffiliate(true);
      setTimeout(() => setCopiedAffiliate(false), 1800);
    } catch { /* clipboard blocked */ }
  }

  return (
    <div className="space-y-6">
      <ServerAdminNav />

      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="py-10 text-sm text-ink-soft">
          Loading server catalog...
        </p>
      ) : provider ? (
        /* ==================== SCREEN 4: INSIDE A PROVIDER ==================== */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <button
                type="button"
                onClick={() => selectProvider(null)}
                className="font-medium text-ink-soft transition-colors hover:text-ink"
              >
                ← Hosting providers
              </button>
              <span className="text-ink-soft">/</span>
              <span className="font-semibold text-ink">{provider.name}</span>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${statusPillClass(provider.status)}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${provider.status === "published" ? "bg-emerald-600" : "bg-amber-600"}`} />
                {provider.status}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/console/servers/edit/providers/${provider.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent"
              >
                Edit provider
              </Link>
              {provider.status === "published" && (
                <Link
                  href={`/servers/providers/${provider.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent"
                >
                  Public page <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              )}
              <Link
                href={`/console/servers/edit/plans/new?provider=${provider.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-on transition-opacity hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden /> Add plan
              </Link>
            </div>
          </div>

          {/* Summary Card */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 shadow-xs">
            <div className="flex min-w-0 items-center gap-4">
              {provider.logo_url ? (
                <SafeImage
                  src={provider.logo_url}
                  alt={`${provider.name} logo`}
                  width={52}
                  height={52}
                  className="h-13 w-13 shrink-0 rounded-xl border border-line bg-white object-contain p-1.5"
                />
              ) : (
                <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-line bg-paper-soft font-display text-xl font-semibold text-ink">
                  {provider.name[0]}
                </span>
              )}
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold text-ink">{provider.name}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-ink-soft">
                  <span>{providerPlans.length} Plans</span>
                  {providerPlanStats?.starting && (
                    <>
                      <span>·</span>
                      <span>
                        From {formatMoney(providerPlanStats.starting.amount, providerPlanStats.starting.currency)}/
                        {providerPlanStats.starting.period === "month" ? "mo" : "hr"}
                      </span>
                    </>
                  )}
                  {providerPlanStats && (
                    <>
                      <span>·</span>
                      <span>{providerPlanStats.categorySummary}</span>
                      <span>·</span>
                      <span>Verified {formatMonthYear(providerPlanStats.latestVerifiedMs)}</span>
                    </>
                  )}
                  {providerPlanStats && providerPlanStats.missingPlans.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                      <AlertTriangle className="h-3 w-3" aria-hidden />
                      {providerPlanStats.missingPlans.length} incomplete spec
                    </span>
                  )}
                </div>
              </div>
            </div>

            {provider.url && (
              <div className="flex items-center gap-2 rounded-xl border border-line bg-paper-soft/60 px-3 py-2 text-xs text-ink-soft">
                <span className="truncate max-w-[260px]">
                  Affiliate link: <strong className="font-medium text-ink">{compactDomain(provider.url)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void copyAffiliate(provider.url)}
                  aria-label="Copy affiliate URL"
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-1 text-[11px] font-medium text-ink hover:border-accent"
                >
                  {copiedAffiliate ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>
            )}
          </section>

          {/* Filter & Sort Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft" aria-hidden />
                <input
                  type="search"
                  value={planQuery}
                  onChange={(e) => setPlanQuery(e.target.value)}
                  placeholder="Search plans..."
                  className="w-48 rounded-lg border border-line bg-white py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-accent"
                />
              </div>

              <button
                type="button"
                onClick={() => setPlanFilter("all")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  planFilter === "all" ? "border-accent bg-accent text-accent-on" : "border-line bg-white text-ink-soft hover:text-ink"
                }`}
              >
                All ({planFilterCounts.all})
              </button>
              {planFilterCounts.unmanagedVps > 0 && (
                <button
                  type="button"
                  onClick={() => setPlanFilter("unmanaged_vps")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    planFilter === "unmanaged_vps" ? "border-accent bg-accent text-accent-on" : "border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  Unmanaged VPS ({planFilterCounts.unmanagedVps})
                </button>
              )}
              {planFilterCounts.managedVps > 0 && (
                <button
                  type="button"
                  onClick={() => setPlanFilter("managed_vps")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    planFilter === "managed_vps" ? "border-accent bg-accent text-accent-on" : "border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  Managed cPanel ({planFilterCounts.managedVps})
                </button>
              )}
              {planFilterCounts.gpu > 0 && (
                <button
                  type="button"
                  onClick={() => setPlanFilter("gpu")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    planFilter === "gpu" ? "border-accent bg-accent text-accent-on" : "border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  GPU ({planFilterCounts.gpu})
                </button>
              )}
              {planFilterCounts.cloud > 0 && (
                <button
                  type="button"
                  onClick={() => setPlanFilter("cloud")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    planFilter === "cloud" ? "border-accent bg-accent text-accent-on" : "border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  Cloud ({planFilterCounts.cloud})
                </button>
              )}
              {planFilterCounts.attention > 0 && (
                <button
                  type="button"
                  onClick={() => setPlanFilter("attention")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    planFilter === "attention"
                      ? "border-amber-500 bg-amber-500 text-white"
                      : "border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400"
                  }`}
                >
                  Needs attention ({planFilterCounts.attention})
                </button>
              )}
            </div>

            <div className="w-48">
              <BrandSelect
                compact
                value={planSort}
                onChange={(v) => setPlanSort(v as "price_asc" | "ram_asc" | "custom")}
                options={SORT_PLANS}
              />
            </div>
          </div>

          {/* Plans Data Table */}
          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-paper-soft/50 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                    <th className="py-3.5 pl-4 pr-3">Plan Name</th>
                    <th className="px-3 py-3.5">Category</th>
                    <th className="px-3 py-3.5">Core Specs</th>
                    <th className="px-3 py-3.5">Price / Renewal</th>
                    <th className="px-3 py-3.5">Spec Health</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="py-3.5 pl-3 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredProviderPlans.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-sm text-ink-soft">
                        No plans match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredProviderPlans.map((plan, index) => {
                      const health = evaluatePlanHealth(plan);
                      const mp = plan.content?.manual_price;
                      const specsLine = [
                        plan.vcpu ? `${plan.vcpu} vCPU` : null,
                        plan.ram_gb ? `${plan.ram_gb} GB RAM` : null,
                        plan.storage_gb
                          ? `${plan.storage_gb} GB${plan.storage_type !== "unknown" ? ` ${plan.storage_type.toUpperCase()}` : ""}`
                          : null,
                        plan.category === "gpu" && plan.gpu_model ? plan.gpu_model : null,
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <tr
                          key={plan.id}
                          draggable
                          onDragStart={() => setDragPlanId(plan.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (dragPlanId === null || dragPlanId === plan.id) return;
                            const fromIdx = filteredProviderPlans.findIndex((x) => x.id === dragPlanId);
                            if (fromIdx < 0) return;
                            const reordered = [...filteredProviderPlans];
                            const [moved] = reordered.splice(fromIdx, 1);
                            reordered.splice(index, 0, moved);
                            setDragPlanId(null);
                            void saveCustomOrder(reordered);
                          }}
                          className="transition-colors hover:bg-paper-soft/35"
                        >
                          <td className="py-3.5 pl-4 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                title="Drag row to reorder"
                                className="cursor-grab text-ink-soft/60 hover:text-ink"
                              >
                                <GripVertical className="h-4 w-4" aria-hidden />
                              </span>
                              <Link
                                href={`/console/servers/edit/plans/${plan.id}`}
                                className="font-semibold text-sm text-ink hover:text-accent hover:underline"
                              >
                                {plan.name}
                              </Link>
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="inline-flex rounded-full border border-line bg-paper-soft px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                              {specificPlanBadge(plan.category, plan.management, plan.content.facts)}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-ink-soft">{specsLine || "No hardware specs"}</td>
                          <td className="px-3 py-3.5">
                            {mp?.amount != null ? (
                              <div>
                                <p className="font-semibold text-ink">
                                  {formatMoney(mp.amount, mp.currency)} / {mp.period === "month" ? "mo" : "hr"}
                                </p>
                                {mp.renewal != null && (
                                  <p className="text-[11px] text-ink-soft">
                                    Renews {formatMoney(mp.renewal, mp.currency)}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-ink-soft">Not listed</span>
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            {health.healthy ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <Check className="h-3 w-3" aria-hidden /> Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                <AlertTriangle className="h-3 w-3" aria-hidden />
                                {health.missingLabels[0]}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            <button
                              type="button"
                              disabled={busyPlanId === plan.id}
                              onClick={() => void togglePlanStatus(plan)}
                              aria-pressed={plan.status === "published"}
                              className="inline-flex items-center gap-2 text-xs font-medium text-ink disabled:opacity-50"
                            >
                              <span
                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                  plan.status === "published" ? "bg-accent" : "bg-line"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                    plan.status === "published" ? "translate-x-4" : "translate-x-1"
                                  }`}
                                />
                              </span>
                              <span className="capitalize">{plan.status}</span>
                            </button>
                          </td>
                          <td className="py-3.5 pl-3 pr-4 text-right">
                            <div className="inline-flex items-center gap-2.5">
                              <Link
                                href={`/console/servers/edit/plans/${plan.id}`}
                                className="font-medium text-ink hover:text-accent"
                              >
                                Edit
                              </Link>
                              {plan.status === "published" && provider.status === "published" && (
                                <Link
                                  href={`/servers/plans/${provider.slug}/${plan.slug}`}
                                  target="_blank"
                                  aria-label={`View ${plan.name} live`}
                                  className="text-ink-soft hover:text-accent"
                                >
                                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper-soft/30 px-4 py-3 text-xs text-ink-soft">
              <span>
                Showing {filteredProviderPlans.length} of {providerPlans.length} plans · Drag rows to set custom sort order
              </span>
              <button
                type="button"
                disabled={verifiablePlans.length === 0}
                onClick={() => setVerifyOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                Verify All Prices
              </button>
            </div>
          </section>

          {verifyOpen && (
            <ConsoleModal
              title={`Confirm price verification for ${provider.name}`}
              onClose={() => {
                if (!verifyingAll) setVerifyOpen(false);
              }}
            >
              <div className="space-y-4 text-sm text-ink-soft">
                <p>
                  This will update <strong className="text-ink">checked_at</strong> to today for{" "}
                  <strong className="text-ink">{verifiablePlans.length}</strong> plan
                  {verifiablePlans.length === 1 ? "" : "s"} that already have a recorded price and source URL.
                </p>
                <p className="text-xs">
                  Plans missing a price or source URL are skipped automatically so unverified pricing is never stamped.
                </p>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={verifyingAll}
                    onClick={() => setVerifyOpen(false)}
                    className="rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={verifyingAll}
                    onClick={() => void verifyAllPricesConfirmed()}
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-on disabled:opacity-50"
                  >
                    {verifyingAll ? "Updating..." : `Confirm & Verify (${verifiablePlans.length})`}
                  </button>
                </div>
              </div>
            </ConsoleModal>
          )}
        </div>
      ) : (
        /* ==================== SCREEN 1: PROVIDERS HUB ==================== */
        <div className="space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-ink">Hosting providers</h1>
              <p className="mt-1 text-sm text-ink-soft">
                Add a provider, then open it to manage its products.
              </p>
            </div>
            <Link
              href="/console/servers/edit/providers/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-on shadow-xs transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add provider
            </Link>
          </header>

          {/* 4-Card KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-ink-soft">Active Providers</p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">{kpis.activeProviders}</p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-ink-soft">Published Plans</p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">{kpis.publishedPlansCount}</p>
              <p className="mt-1.5 text-xs text-ink-soft">{kpis.categorySubtitle}</p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-ink-soft">Stale Prices (&gt;30d)</p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">{kpis.staleCount}</p>
              <span
                className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  kpis.staleCount === 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {kpis.staleCount === 0 ? "Up to date" : `${kpis.staleCount} need recheck`}
              </span>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-soft">Incomplete Specs</p>
                {kpis.incompleteCount > 0 && <span className="h-2 w-2 rounded-full bg-amber-500" />}
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-ink">{kpis.incompleteCount}</p>
              <span
                className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  kpis.incompleteCount === 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {kpis.incompleteCount === 0 ? "All complete" : `${kpis.incompleteCount} pending review`}
              </span>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search providers..."
                  className="w-56 rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-accent"
                />
              </div>

              {(["all", "published", "draft", "archived"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    statusFilter === st
                      ? "border-accent bg-accent text-accent-on"
                      : "border-line bg-white text-ink-soft hover:text-ink"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="w-48">
              <BrandSelect
                compact
                value={providerSort}
                onChange={(v) => setProviderSort(v as "updated" | "name" | "plans")}
                options={SORT_PROVIDERS}
              />
            </div>
          </div>

          {/* 3-Column Provider Grid */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {providerCards.map(({ provider: p, stats }) => (
              <div
                key={p.id}
                className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-xs transition-colors hover:border-accent"
              >
                <div className="flex items-start gap-3.5">
                  {p.logo_url ? (
                    <SafeImage
                      src={p.logo_url}
                      alt={`${p.name} logo`}
                      width={44}
                      height={44}
                      className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white object-contain p-1"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-paper-soft font-display text-lg font-semibold text-ink">
                      {p.name[0]}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => selectProvider(p.id)}
                        className="truncate text-left font-display text-lg font-bold text-ink hover:text-accent"
                      >
                        {p.name}
                      </button>
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${statusPillClass(p.status)}`}>
                        {p.status === "published" && <Check className="h-3 w-3" aria-hidden />}
                        {p.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {stats.totalPlans} {stats.totalPlans === 1 ? "plan" : "plans"} · {stats.categorySummary}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 text-xs text-ink-soft">
                  <p>
                    {stats.starting
                      ? `From ${formatMoney(stats.starting.amount, stats.starting.currency)}/${stats.starting.period === "month" ? "mo" : "hr"}`
                      : "No starting price"}
                    {" · "}Verified {formatMonthYear(stats.latestVerifiedMs)}
                  </p>
                  <div>
                    {stats.missingPlans.length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        <AlertTriangle className="h-3 w-3" aria-hidden />
                        {stats.missingPlans.length} missing spec
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Check className="h-3 w-3" aria-hidden /> All specs complete
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => selectProvider(p.id)}
                    className="inline-flex items-center gap-1 text-accent hover:underline"
                  >
                    Manage plans →
                  </button>
                  <Link
                    href={`/console/servers/edit/providers/${p.id}`}
                    aria-label={`Edit ${p.name}`}
                    className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-accent hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </div>
              </div>
            ))}

            {/* Final Add New Provider Card */}
            <Link
              href="/console/servers/edit/providers/new"
              className="flex min-h-[190px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-paper-soft/40 p-6 text-center transition-colors hover:border-accent hover:bg-white"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-ink-soft">
                <Plus className="h-5 w-5" aria-hidden />
              </span>
              <span className="mt-3 font-display text-sm font-semibold text-ink">+ Add new provider</span>
              <span className="mt-1 text-xs text-ink-soft">Connect a hosting company and plans</span>
            </Link>
          </div>

          {/* Slim Data Health Alert Bar */}
          {kpis.incomplete.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                <span>
                  {kpis.incomplete.length}{" "}
                  {kpis.incomplete.length === 1 ? "plan" : "plans"} missing spec ({kpis.incomplete[0].labels.join(", ")}):{" "}
                  <strong>
                    {kpis.incomplete[0].providerName} {kpis.incomplete[0].plan.name}
                  </strong>
                </span>
              </div>
              <Link
                href={`/console/servers/edit/plans/${kpis.incomplete[0].plan.id}`}
                className="font-semibold text-accent hover:underline"
              >
                Review plan →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
