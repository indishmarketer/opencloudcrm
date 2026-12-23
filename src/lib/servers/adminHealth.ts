import type { Catalog, Plan, Provider } from "@/lib/servers/schemas";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";

export type PlanHealth = {
  missingLabels: string[];
  hasBandwidth: boolean;
  hasHardware: boolean;
  hasPrice: boolean;
  isStale: boolean;
  checkedAtMs: number | null;
  healthy: boolean;
};

export function evaluatePlanHealth(plan: Plan, now = Date.now()): PlanHealth {
  const facts = Array.isArray(plan.content?.facts) ? plan.content.facts : [];
  const hasBandwidth =
    plan.category === "cloud" ||
    plan.category === "gpu" ||
    facts.some((f) => /transfer|bandwidth/i.test(f.label) && Boolean(f.value?.trim()));
  const hasHardware =
    plan.category === "cloud" ||
    (plan.category === "gpu"
      ? Boolean(plan.gpu_model || plan.vram_gb || (plan.vcpu && plan.ram_gb))
      : Boolean(plan.vcpu && plan.ram_gb && plan.storage_gb));
  const price = plan.content?.manual_price ?? null;
  const hasPrice = price?.amount != null;
  const parsedChecked = price?.checked_at ? Date.parse(price.checked_at) : NaN;
  const checkedAtMs = Number.isFinite(parsedChecked) ? parsedChecked : null;
  const isStale = Boolean(
    hasPrice && (checkedAtMs === null || now - checkedAtMs > 30 * 86400000),
  );

  const missingLabels: string[] = [];
  if (!hasBandwidth) missingLabels.push("Missing BW");
  if (!hasHardware) missingLabels.push("Missing specs");
  if (!hasPrice) missingLabels.push("Missing price");

  return {
    missingLabels,
    hasBandwidth,
    hasHardware,
    hasPrice,
    isStale,
    checkedAtMs,
    healthy: missingLabels.length === 0,
  };
}

export function planNumericPrice(plan: Plan): number | null {
  const raw = plan.content?.manual_price?.amount;
  if (raw === null || raw === undefined) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function comparePlansLowToHigh(a: Plan, b: Plan): number {
  const pa = planNumericPrice(a);
  const pb = planNumericPrice(b);
  if (pa !== null && pb !== null && pa !== pb) return pa - pb;
  if (pa !== null && pb === null) return -1;
  if (pa === null && pb !== null) return 1;
  return (a.ram_gb ?? 99999) - (b.ram_gb ?? 99999) || a.id - b.id;
}

export function providerSummaryStats(provider: Provider, plans: Plan[], now = Date.now()) {
  const own = plans.filter((p) => p.provider_id === provider.id);
  const publishedOwn = own.filter((p) => p.status === "published");
  const target = publishedOwn.length ? publishedOwn : own;

  let starting: { amount: string; currency: string; period: string } | null = null;
  let startingNum = Infinity;
  let latestVerifiedMs: number | null = null;
  const missingPlans: { plan: Plan; health: PlanHealth }[] = [];

  for (const plan of target) {
    const p = plan.content?.manual_price;
    if (p?.amount != null) {
      const n = Number(p.amount);
      if (Number.isFinite(n) && n < startingNum) {
        startingNum = n;
        starting = { amount: p.amount, currency: p.currency, period: p.period };
      }
    }
    const health = evaluatePlanHealth(plan, now);
    if (health.checkedAtMs && (!latestVerifiedMs || health.checkedAtMs > latestVerifiedMs)) {
      latestVerifiedMs = health.checkedAtMs;
    }
    if (!health.healthy) {
      missingPlans.push({ plan, health });
    }
  }

  const cats = [...new Set(target.map((p) => CATEGORY_LABELS[p.category]))];
  const managements = new Set(target.map((p) => p.management).filter((m) => m !== "unknown"));
  let mgmtLabel = "";
  if (managements.has("managed") && managements.has("self_managed")) mgmtLabel = "VPS & Managed";
  else if (managements.has("managed")) mgmtLabel = "Managed";
  else if (managements.has("self_managed")) mgmtLabel = "Self-Managed";

  return {
    totalPlans: own.length,
    publishedPlans: publishedOwn.length,
    starting,
    startingNum: Number.isFinite(startingNum) ? startingNum : Infinity,
    latestVerifiedMs,
    missingPlans,
    categorySummary: mgmtLabel || cats.join(" & ") || "Hosting",
  };
}

export function computeCatalogKpis(catalog: Catalog, now = Date.now()) {
  const activeProviders = catalog.providers.filter((p) => p.status === "published").length;
  const publishedPlans = catalog.plans.filter((p) => p.status === "published");
  const categories = [...new Set(publishedPlans.map((p) => CATEGORY_LABELS[p.category]))];

  let staleCount = 0;
  const incomplete: { plan: Plan; providerName: string; labels: string[] }[] = [];

  for (const plan of publishedPlans) {
    const h = evaluatePlanHealth(plan, now);
    if (h.isStale) staleCount++;
    if (!h.healthy) {
      incomplete.push({ plan, providerName: plan.provider_name, labels: h.missingLabels });
    }
  }

  return {
    activeProviders,
    publishedPlansCount: publishedPlans.length,
    categorySubtitle: categories.length ? `Across ${categories.join(" & ")}` : "No published categories",
    staleCount,
    incompleteCount: incomplete.length,
    incomplete,
  };
}
