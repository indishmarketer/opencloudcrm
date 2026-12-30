import { z } from "zod";
import { searchWords } from "@/lib/servers/matching";
import { parseServerSearch } from "@/lib/servers/search";
import { defaultFilters } from "@/lib/servers/finder";
import { manualPriceSchema, type ProductCategory } from "@/lib/servers/editorial";
import { moneyUnits } from "@/lib/servers/pricing";
import { planFullName } from "@/lib/seoTitle";

export const productDocumentSchema = z.object({
  facts: z.array(z.object({label:z.string(),value:z.string()})).default([]),
  best_for: z.array(z.string()).default([]),
  id: z.number().int(), name: z.string(), slug: z.string(), provider_id: z.number().int(), provider_name: z.string(), provider_slug: z.string(),
  logo_url: z.string().nullable(), category: z.enum(["vps", "gpu", "cloud"]), summary: z.string(), aliases: z.array(z.string()), tags: z.array(z.string()),
  vcpu: z.number().nullable(), ram_gb: z.number().nullable(), storage_gb: z.number().nullable(), storage_type: z.string(), management: z.string(),
  gpu_model: z.string().nullable(), gpu_count: z.number().nullable(), vram_gb: z.number().nullable(), price: manualPriceSchema.nullable(), version: z.number(), path: z.string(),
});
export type DirectoryProduct = z.infer<typeof productDocumentSchema>;
export const DIRECTORY_PAGE_SIZE = 12;
export const directoryQuerySchema = z.object({ q: z.string().trim().max(200).default(""), category: z.enum(["all", "vps", "gpu", "cloud"]).default("all"), page: z.number().int().min(1).max(1000).default(1), sort: z.enum(["cost", "match"]).default("cost"),
  provider: z.string().trim().max(200).default(""), management: z.enum(["any", "managed", "self_managed"]).default("any"), minRam: z.number().int().min(0).max(100000).default(0), maxBudget: z.string().regex(/^$|^\d{1,9}(\.\d{1,6})?$/).default("") }).strict();
export type DirectoryQuery = z.infer<typeof directoryQuerySchema>;
export type DirectoryResult = { products: DirectoryProduct[]; total: number; page: number; suggestions: string[]; unresolved: boolean; version: string; notice: string };
const phrase = (s: string) => searchWords(s).join(" ");
const contains = (text: string, term: string) => (` ${text} `).includes(` ${term} `);

export function nativeDirectorySearch(products: DirectoryProduct[], query: DirectoryQuery, version: string, now = Date.now()) {
  const facets = { providers: [...new Map(products.map((p) => [p.provider_slug, { value: p.provider_slug, label: p.provider_name }])).values()], regions: [], gpuModels: [...new Set(products.flatMap((p) => p.gpu_model ? [p.gpu_model] : []))], currencies: [], storageTypes: [] };
  const parsed = parseServerSearch(query.q, facets);
  const f = { ...defaultFilters(), sort: query.sort, provider: query.provider, management: query.management, minRam: query.minRam, ...(query.maxBudget?{budget:query.maxBudget,currency:'USD',budgetBasis:'month' as const}:{}), ...parsed.patch };
  const normalized = phrase(query.q);
  const namedProviders = products.filter((p) => contains(normalized, phrase(p.provider_name)) || contains(normalized, phrase(p.provider_slug))).map((p) => p.provider_id);
  const namedPlans = products.filter((p) => contains(normalized, phrase(p.name)) || p.aliases.some((a) => contains(normalized, phrase(a))));
  const named = new Set(namedPlans.map((p) => p.id));
  const namedOnlyQuery = namedPlans.some(p=>[p.name,...p.aliases].some(name=>[phrase(name),`${phrase(p.provider_name)} ${phrase(name)}`,`${phrase(p.provider_slug)} ${phrase(name)}`].includes(normalized)));
  const notices=parsed.notices.filter(notice=>!namedOnlyQuery||!/Specify RAM/.test(notice));
  const unknownExclusiveProvider = /\bonly\s+[a-z][a-z0-9-]+/i.test(query.q) && !namedProviders.length && !/\bonly\s+(?:vps|gpu|cloud|managed|self|a|the)\b/i.test(query.q);
  const category: ProductCategory | "all" = query.category !== "all" ? query.category : f.category !== "all" ? f.category : !named.size && /\bcloud\b/i.test(parsed.text) ? "cloud" : "all";
  const hardCandidates = products.filter((p) => {
    if (unknownExclusiveProvider) return false;
    if (category !== "all" && p.category !== category) return false;
    if (namedProviders.length && !namedProviders.includes(p.provider_id)) return false;
    if (named.size && !named.has(p.id)) return false;
    if (f.provider && p.provider_slug !== f.provider) return false;
    if ([[p.vcpu,f.minCpu],[p.ram_gb,f.minRam],[p.storage_gb,f.minStorage],[p.vram_gb,f.minVram],[p.gpu_count,f.minGpuCount]].some(([v,min]) => min! > 0 && (v === null || v! < min!))) return false;
    if (f.gpuModel && p.gpu_model !== f.gpuModel) return false;
    if (f.management !== "any" && p.management !== f.management) return false;
    if (f.storageType !== "any" && p.storage_type !== f.storageType) return false;
    if (f.currency && p.price?.currency !== f.currency) return false;
    if (f.budget) {
      const price = p.price;
      const checked = Date.parse(price?.checked_at ?? "");
      if (!price || price.amount === null || !price.source_url || !Number.isFinite(checked) || checked > now || now - checked > 7*86400000 || price.period !== f.budgetBasis || moneyUnits(price.amount) > moneyUnits(f.budget)) return false;
    }
    return true;
  });
  let words = searchWords(parsed.text.replace(/\b(?:only|show|looking|to|host|run|my|with|please|cloud|application|applications|plan|plans|option|options|some|of|would|like)\b/gi," "));
  if (/\b(?:crm|n8n|automation|automations|website|app|apps)\b/i.test(query.q)) {
    // Use editorial tags for workloads; no hardware or compatibility is inferred here.
    words = words.map((w) => w === "automations" ? "automation" : w === "apps" ? "app" : w);
  }
  const native = hardCandidates.filter((p) => { const text = new Set(searchWords([p.name,p.provider_name,p.provider_slug,p.summary,p.gpu_model,...p.aliases,...p.tags].join(" "))); return words.every((w) => text.has(w)); });
  if (f.sort === "cost") native.sort((a, b) => {
    const aHas = a.price?.amount != null;
    const bHas = b.price?.amount != null;
    if (aHas !== bHas) return aHas ? -1 : 1;
    if (aHas && bHas) {
      if (a.price!.period !== b.price!.period) return a.price!.period === "month" ? -1 : 1;
      if (a.price!.currency === b.price!.currency) {
        const av = moneyUnits(a.price!.amount!);
        const bv = moneyUnits(b.price!.amount!);
        if (av !== bv) return av < bv ? -1 : 1;
      } else {
        return a.price!.currency.localeCompare(b.price!.currency);
      }
    }
    return (a.ram_gb ?? 999999) - (b.ram_gb ?? 999999) || a.id - b.id;
  });
  const suggestions = native.length ? [] : [...new Set(hardCandidates.map((p) => planFullName(p.provider_name, p.name)))].slice(0,3);
  const unparsedConstraint = notices.some(n => /Choose a currency|Specify RAM|both VPS/.test(n));
  const result: DirectoryResult = { products: native.slice((query.page-1)*DIRECTORY_PAGE_SIZE,query.page*DIRECTORY_PAGE_SIZE), total: native.length, page: query.page, suggestions, unresolved: native.length === 0 && hardCandidates.length > 0 && words.length > 0, version, notice: notices.join(" ") };
  if(unparsedConstraint) { result.unresolved=false; result.products=[]; result.total=0; result.notice=notices.join(' ') || 'Please specify RAM, storage, or a currency and billing period for a budget.'; }
  const scored=hardCandidates.map(product=>{const text=new Set(searchWords([product.name,product.provider_name,product.summary,...product.aliases,...product.tags].join(' ')));return {product,score:words.filter(w=>text.has(w)).length};}).sort((a,b)=>b.score-a.score||a.product.id-b.product.id);
  return { result, candidates: scored.slice(0,12).map(v=>v.product), hardCandidates };
}
