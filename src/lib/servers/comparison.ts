import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { formatMoney } from "@/lib/servers/pricing";
import { cpuCountLabel } from "@/lib/servers/format";

export function comparisonIds(value: string) {
  return [...new Set(value.split(",").filter(id => /^[1-9]\d{0,9}$/.test(id)).map(Number))].filter(id=>id<=2147483647).slice(0,4);
}

export function comparisonRows(products: DirectoryProduct[]) {
  const row = (label: string, get: (p: DirectoryProduct) => string) => ({label,values:products.map(get)});
  const rows = [
    row("Category",p=>p.category.toUpperCase()),
    row("CPU",p=>cpuCountLabel(p.vcpu,p.facts)),
    row("RAM",p=>p.ram_gb===null?"Not specified":`${p.ram_gb} GB`),
    row("Storage",p=>p.storage_gb===null?"Not specified":`${p.storage_gb} GB ${p.storage_type.toUpperCase()}`),
    row("Management",p=>p.management.replaceAll("_"," ")),
  ];
  if(products.some(p=>p.price?.renewal!==null&&p.price?.renewal!==undefined)) rows.push(row("Renews at",p=>p.price?.renewal!=null?`${formatMoney(p.price.renewal,p.price.currency)} / ${p.price.period}`:"Not specified"));
  if(products.some(p=>p.price?.checked_at)) rows.push(row("Price checked",p=>{const t=Date.parse(p.price?.checked_at??"");return Number.isFinite(t)?new Date(t).toISOString().slice(0,10):"Not verified";}));
  if(products.some(p=>p.category==='gpu')) rows.push(row("GPU",p=>p.gpu_model?`${p.gpu_count??"?"} × ${p.gpu_model}`:"Not listed"),row("VRAM per GPU",p=>p.vram_gb===null?"Not listed":`${p.vram_gb} GB`));
  const labels=new Map<string,string>();
  for(const p of products) for(const f of p.facts) {const key=f.label.trim().toLowerCase();if(!labels.has(key))labels.set(key,f.label);}
  for(const [key,label] of labels) rows.push(row(label,p=>p.facts.find(f=>f.label.trim().toLowerCase()===key)?.value??"Not specified"));
  return rows;
}

/** Readable, shareable comparison URLs: /servers/compare/hostinger-kvm-1-vs-hosting-com-linux-vps-4gb.
 * Each side is "<provider slug>-<plan slug>", taken from the product's own path. */
export function productCompareKey(p: { path: string }) {
  const [, , , provider, plan] = p.path.split("/");
  return `${provider}-${plan}`;
}
export function compareSlug(products: { path: string }[]) {
  return products.map(productCompareKey).sort().join("-vs-");
}
export function productsFromCompareSlug<T extends { path: string }>(slug: string, all: T[]) {
  const byKey = new Map(all.map((p) => [productCompareKey(p), p]));
  const parts = slug.split("-vs-").slice(0, 4);
  const found = parts.flatMap((k) => { const p = byKey.get(k); return p ? [p] : []; });
  return found.length === parts.length ? [...new Set(found)] : [];
}
