"use client";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { Cpu, MemoryStick, HardDrive, Gauge, Zap, Check } from "lucide-react";
import type { ComponentType } from "react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import { formatMoney } from "@/lib/servers/pricing";
import { useServerShortlist } from "@/components/servers/ServerShortlist";

/** Compact price everywhere (listing cards, compare table, plan hero). Commitment/renewal
 * detail belongs to the admin's own article and the compare table's explicit rows, not a
 * hero-card disclosure. `detailed` adds one quiet renewal line, used only on the plan page
 * where there's room for it. */
export function ProductPrice({product,detailed=false}:{product:DirectoryProduct;detailed?:boolean}) {
  const p=product.price;
  if(!p || p.amount===null)return <p className="sd-price sd-muted">Price not listed</p>;
  const checked=Date.parse(p.checked_at??'');
  const verified=Number.isFinite(checked)&&(Date.now()-checked)<7*86400000;
  return <div className="sd-price-block">
    <div className="sd-price-row"><p className="sd-price">{formatMoney(p.amount,p.currency)}<span> / {p.period}</span></p>{verified&&<span className="sd-verified-badge"><Check size={12}/> Verified</span>}</div>
    {detailed&&p.renewal!==null&&<p className="sd-renewal-note">Renews at {formatMoney(p.renewal,p.currency)} / {p.period}{p.renewal===p.amount?' (locked price)':''}</p>}
  </div>;
}
export function ProductCompare({product}:{product:DirectoryProduct}) {
  const {ids,toggle}=useServerShortlist();
  return <label className="sd-compare-check"><input type="checkbox" aria-label={`Compare ${product.provider_name} ${product.name}`} checked={ids.includes(product.id)} disabled={ids.length>=4&&!ids.includes(product.id)} onChange={()=>toggle(product.id)}/> Compare</label>;
}
function bandwidthFact(p: DirectoryProduct) {
  return p.facts.find((f) => /transfer|bandwidth/i.test(f.label))?.value ?? null;
}
function specBoxes(p: DirectoryProduct): { icon: ComponentType<{ size?: number }>; label: string }[] {
  if (p.category === "gpu") return [
    { icon: Zap, label: `${p.gpu_count ?? "?"} × ${p.gpu_model || "GPU"}` },
    { icon: Zap, label: p.vram_gb ? `${p.vram_gb} GB VRAM` : "VRAM not specified" },
    { icon: MemoryStick, label: p.ram_gb ? `${p.ram_gb} GB RAM` : "RAM not specified" },
    { icon: HardDrive, label: p.storage_gb ? `${p.storage_gb} GB ${p.storage_type}` : "Storage not specified" },
  ];
  return [
    { icon: Cpu, label: p.vcpu ? `${p.vcpu} vCPU` : "vCPU not specified" },
    { icon: MemoryStick, label: p.ram_gb ? `${p.ram_gb} GB RAM` : "RAM not specified" },
    { icon: HardDrive, label: p.storage_gb ? `${p.storage_gb} GB ${p.storage_type === "unknown" ? "storage" : p.storage_type.toUpperCase()}` : "Storage not specified" },
    { icon: Gauge, label: bandwidthFact(p) || p.management.replaceAll("_", " ") },
  ];
}
export default function DirectoryCards({products}:{products:DirectoryProduct[]}) {
  return <div className="sd-grid">{products.map((p) =>
    <article key={p.id} className="sd-card">
      <div className="sd-card-provider">{p.logo_url && <SafeImage src={p.logo_url} alt={`${p.provider_name} logo`} width={40} height={40}/>}<Link href={`/servers/providers/${p.provider_slug}`}>{p.provider_name}</Link><span>{CATEGORY_LABELS[p.category]}</span></div>
      <h3><Link href={p.path}>{p.name}</Link></h3>
      <div className="sd-card-specs">{specBoxes(p).map((s, i) => <div key={i}><s.icon size={14}/>{s.label}</div>)}</div>
      {p.best_for[0] && <p className="sd-card-bestfor"><strong>Best for:</strong> {p.best_for[0]}</p>}
      <div className="sd-card-footer">
        <ProductPrice product={p}/>
        <div className="sd-card-actions"><Link href={p.path} className="sf-button sf-button-primary">View details →</Link><ProductCompare product={p}/></div>
      </div>
    </article>
  )}</div>;
}
