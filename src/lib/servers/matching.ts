import { priceFreshness } from "@/lib/servers/schemas";
import type { FinderFilters, FinderResponse, Match, PublicOffer } from "@/lib/servers/finder";
import { estimateOffer, moneyUnits } from "@/lib/servers/pricing";

export function searchWords(value: string): string[] {
  return value.normalize("NFKC").toLowerCase().replace(/(\p{L})(\d)/gu, "$1 $2").replace(/(\d)(\p{L})/gu, "$1 $2").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean);
}

export const EUROPE = new Set(["DE", "FI", "FR", "GB", "NL", "IE", "SE", "NO", "ES", "IT", "PL", "CH", "AT", "BE", "DK", "PT", "CZ", "RO", "IS", "EE", "LT", "LV", "HU", "GR", "BG", "HR", "SK", "SI", "LU", "MT", "CY"]);
export function observedAvailability(offer: PublicOffer, now = Date.now()): PublicOffer["availability"] {
  if (offer.availability === "unavailable") return "unavailable";
  const at = offer.availability_checked_at ? Date.parse(offer.availability_checked_at) : NaN;
  return offer.availability === "available" && at <= now && now - at <= 15 * 60000 ? "available" : "unknown";
}
export function matchesRegion(offer: PublicOffer, region: string): boolean {
  return !region || (region === "@europe" ? EUROPE.has(offer.country_code ?? "") : offer.region === region || offer.country_code === region);
}

function rejectReason(offer: PublicOffer, f: FinderFilters, now: number): string | null {
  const p = offer.plan;
  if (f.category !== "all" && p.category !== f.category) return "Server category";
  if (f.provider && offer.provider.slug !== f.provider) return "Provider";
  if (f.currency && offer.pricing.currency !== f.currency) return "Currency";
  if (!matchesRegion(offer, f.region)) return "Location";
  if (!f.allowInterruptible && offer.rental_type === "interruptible") return "Interruption tolerance";
  if (f.availableOnly && observedAvailability(offer, now) !== "available") return "Recently observed availability";
  for (const [value, min] of [[p.vcpu, f.minCpu], [p.ram_gb, f.minRam], [p.storage_gb, f.minStorage], [p.vram_gb, f.minVram], [p.gpu_count, f.minGpuCount]]) {
    if (min! > 0 && (value === null || value! < min!)) return "Minimum hardware requirements";
  }
  if (f.gpuModel && p.gpu_model !== f.gpuModel) return "GPU model";
  if (f.management !== "any" && p.management !== f.management) return "Management";
  if (f.architecture !== "any" && p.architecture !== f.architecture) return "CPU architecture";
  if (f.storageType !== "any" && p.storage_type !== f.storageType) return "Storage type";
  if (f.cpuAllocation !== "any" && p.cpu_allocation !== f.cpuAllocation) return "CPU allocation";
  const words = new Set(searchWords([offer.name, offer.region, offer.country_code, offer.provider.name, offer.provider.slug, p.name, p.slug, p.description, p.gpu_model, ...(p.search_keywords ?? [])].join(" ")));
  if (!searchWords(f.q).every((token) => words.has(token))) return "Search terms";
  return null;
}

export function buildMatch(offer: PublicOffer, f: FinderFilters, now = Date.now()): Match | null {
  const freshness = priceFreshness(offer.verified_at, now, offer);
  if (freshness !== "fresh" && !(f.includeStale && freshness === "stale")) return null;
  if (observedAvailability(offer, now) === "unavailable") return null;
  const estimate = estimateOffer(offer, f);
  const reasons = ["Meets your selected requirements"];
  if (f.region) reasons.push(`Location: ${offer.region}`);
  if (f.minRam) reasons.push(`At least ${f.minRam} GB system RAM`);
  if (f.minVram) reasons.push(`At least ${f.minVram} GB VRAM per GPU`);
  const cautions = [...estimate.warnings];
  if (offer.plan.management === "self_managed") cautions.push("You manage the operating system, updates, and recovery.");
  if (observedAvailability(offer, now) === "unknown") cautions.push("Availability is unknown. Check capacity with the provider.");
  if (freshness === "stale") cautions.push("This price needs rechecking and is excluded from confirmed budget matches.");
  return { offer, estimate, reasons, cautions, freshness, availability: observedAvailability(offer, now) };
}

export function searchOffers(offers: PublicOffer[], f: FinderFilters, now = Date.now()): FinderResponse {
  const visible = offers.filter((o) => ["fresh", "stale"].includes(priceFreshness(o.verified_at, now, o)) && observedAvailability(o, now) !== "unavailable");
  const facets = {
    providers: [...new Map(visible.map((o) => [o.provider.slug, { value: o.provider.slug, label: o.provider.name }])).values()].sort((a, b) => a.label.localeCompare(b.label)),
    regions: [...new Set(visible.map((o) => o.region))].sort(), currencies: [...new Set(visible.map((o) => o.pricing.currency))].sort(),
    gpuModels: [...new Set(visible.flatMap((o) => o.plan.gpu_model ? [o.plan.gpu_model] : []))].sort(),
  };
  const excluded = new Map<string, number>();
  const results: Match[] = [];
  for (const offer of visible) {
    const match = buildMatch(offer, f, now);
    let reason = !match ? "Price freshness" : rejectReason(offer, f, now);
    if (!reason && match && f.budget) {
      const amount = f.budgetBasis === "hour" ? match.estimate.hourlyCompute : match.estimate.monthly;
      if (!match.estimate.complete || match.freshness !== "fresh" || amount === null) reason = "Budget cannot be verified with current billing information";
      else if (moneyUnits(amount) > moneyUnits(f.budget)) reason = "Budget";
      else match.reasons.push(f.budgetBasis === "hour" ? "Within your hourly compute budget; extras are shown separately" : "Within your monthly estimate budget");
    }
    if (reason) excluded.set(reason, (excluded.get(reason) ?? 0) + 1);
    else if (match) results.push(match);
  }
  results.sort((a, b) => {
    if (a.freshness !== b.freshness) return a.freshness === "fresh" ? -1 : 1;
    if (f.sort !== "recent") {
      if (a.estimate.complete !== b.estimate.complete) return a.estimate.complete ? -1 : 1;
      // Different currencies cannot be compared numerically without verified FX.
      const currency = a.estimate.currency.localeCompare(b.estimate.currency);
      if (currency) return currency;
      const av = f.budgetBasis === "hour" ? a.estimate.hourlyCompute : a.estimate.monthly;
      const bv = f.budgetBasis === "hour" ? b.estimate.hourlyCompute : b.estimate.monthly;
      if (av === null && bv !== null) return 1;
      if (bv === null && av !== null) return -1;
      if (av !== null && bv !== null) { const difference = moneyUnits(av) - moneyUnits(bv); if (difference) return difference < BigInt(0) ? -1 : 1; }
    }
    return Date.parse(b.offer.verified_at) - Date.parse(a.offer.verified_at) || a.offer.id - b.offer.id;
  });
  return { results: results.slice((f.page - 1) * 25, f.page * 25), total: results.length, page: f.page, pageSize: 25, facets, excluded: [...excluded].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count), generatedAt: new Date(now).toISOString(), availableCount: visible.length };
}
