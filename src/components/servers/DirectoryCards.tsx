"use client";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { Cpu, MemoryStick, HardDrive, Gauge, Zap, Check } from "lucide-react";
import type { ComponentType } from "react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import { formatMoney } from "@/lib/servers/pricing";
import { useServerShortlist } from "@/components/servers/ServerShortlist";
import { shortValue } from "@/lib/servers/format";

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
    {detailed&&p.renewal!==null&&<p className="sd-renewal-note">Renews at {formatMoney(p.renewal,p.currency)} / {p.period}</p>}
  </div>;
}
/** `large` renders a full-width bordered "Compare Plan" button matching the plan page's
 * Visit-provider button (the reference design for that page); everywhere else (card
 * footers, compact listings) keeps the small inline checkbox. Same underlying shortlist
 * toggle either way. */
export function ProductCompare({product,large=false}:{product:DirectoryProduct;large?:boolean}) {
  const {ids,toggle}=useServerShortlist();
  const active=ids.includes(product.id);
  const disabled=ids.length>=4&&!active;
  if(large) return <button type="button" className={`sf-button sf-button-secondary sd-cta-large sd-compare-btn${active?' active':''}`} disabled={disabled} aria-pressed={active} onClick={()=>toggle(product.id)}>{active?'✓ Added to Compare':'Compare Plan'}</button>;
  return <label className="sd-compare-check"><input type="checkbox" aria-label={`Compare ${product.provider_name} ${product.name}`} checked={active} disabled={disabled} onChange={()=>toggle(product.id)}/> Compare</label>;
}
export function bandwidthFact(p: DirectoryProduct) {
  return p.facts.find((f) => /transfer|bandwidth/i.test(f.label))?.value ?? null;
}
function specBoxes(p: DirectoryProduct): { icon: ComponentType<{ size?: number }>; label: string }[] {
  const bandwidth = bandwidthFact(p);
  const management = p.management && p.management !== "unknown" ? p.management.replaceAll("_", " ") : null;
  if (p.category === "gpu") return [
    { icon: Zap, label: p.gpu_model ? `${p.gpu_count ?? "?"} × ${p.gpu_model}` : "—" },
    { icon: Zap, label: p.vram_gb ? `${p.vram_gb} GB VRAM` : "—" },
    { icon: MemoryStick, label: p.ram_gb ? `${p.ram_gb} GB RAM` : "—" },
    { icon: HardDrive, label: p.storage_gb ? `${p.storage_gb} GB ${p.storage_type}` : "—" },
  ];
  return [
    { icon: Cpu, label: p.vcpu ? `${p.vcpu} vCPU` : "—" },
    { icon: MemoryStick, label: p.ram_gb ? `${p.ram_gb} GB RAM` : "—" },
    { icon: HardDrive, label: p.storage_gb ? `${p.storage_gb} GB ${p.storage_type === "unknown" ? "" : p.storage_type.toUpperCase()}`.trim() : "—" },
    { icon: Gauge, label: shortValue(bandwidth) ? `${shortValue(bandwidth)} BW` : (management ?? "—") },
  ];
}
export default function DirectoryCards({products,view="grid"}:{products:DirectoryProduct[];view?:"grid"|"list"}) {
  return <div className={view==="list"?"sd-grid sd-grid-list":"sd-grid"}>{products.map((p) =>
    <article key={p.id} className="sd-card">
      <div className="sd-card-provider">{p.logo_url && <SafeImage src={p.logo_url} alt={`${p.provider_name} logo`} width={40} height={40}/>}<Link href={`/servers/providers/${p.provider_slug}`}>{p.provider_name}</Link><span>{CATEGORY_LABELS[p.category]}</span></div>
      <h3><Link href={p.path}>{p.name}</Link></h3>
      <div className="sd-card-specs">{specBoxes(p).map((s, i) => <div key={i}><s.icon size={14}/><span>{s.label}</span></div>)}</div>
      {p.best_for[0] && <p className="sd-card-bestfor"><strong>Best for:</strong> {p.best_for[0]}</p>}
      <div className="sd-card-footer">
        <ProductPrice product={p}/>
        <div className="sd-card-actions"><Link href={p.path} className="sf-button sf-button-primary">View details →</Link><ProductCompare product={p}/></div>
      </div>
    </article>
  )}</div>;
}
