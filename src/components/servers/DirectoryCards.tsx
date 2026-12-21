"use client";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import { formatMoney } from "@/lib/servers/pricing";
import { useServerShortlist } from "@/components/servers/ServerShortlist";
/** Compact price only -- used in listing cards, the compare table's price cell, and the
 * plan-page hero. Commitment/renewal/checked-date/terms belong to the admin-written article
 * and the compare table's explicit rows, never a hero-card disclosure: hiding them behind
 * one broke the compare table, and repeating them again below the article just duplicated
 * whatever the admin already wrote there. */
export function ProductPrice({product}:{product:DirectoryProduct}) {
  const p=product.price;
  if(!p || p.amount===null)return <p className="sd-price sd-muted">Price not listed</p>;
  const amount=Number(p.amount),renewal=p.renewal===null?null:Number(p.renewal);
  const discountPct=renewal&&renewal>amount?Math.round((1-amount/renewal)*100):null;
  return <div className="sd-price-row"><p className="sd-price">{formatMoney(p.amount,p.currency)}<span> / {p.period}</span></p>{discountPct!==null&&discountPct>0&&<span className="sd-offer-badge">Save {discountPct}%</span>}</div>;
}
export function ProductCompare({product}:{product:DirectoryProduct}) {
  const {ids,toggle}=useServerShortlist();
  return <label className="sd-compare-check"><input type="checkbox" aria-label={`Compare ${product.provider_name} ${product.name}`} checked={ids.includes(product.id)} disabled={ids.length>=4&&!ids.includes(product.id)} onChange={()=>toggle(product.id)}/> Compare</label>;
}
export default function DirectoryCards({products}:{products:DirectoryProduct[]}) {
  const {ids:selected,toggle:onSelect}=useServerShortlist();
  return <div className="sd-grid">{products.map(p=><article key={p.id} className="sd-card"><div className="sd-card-provider">{p.logo_url&&<SafeImage src={p.logo_url} alt={`${p.provider_name} logo`} width={40} height={40}/>}<Link href={`/servers/providers/${p.provider_slug}`}>{p.provider_name}</Link><span>{CATEGORY_LABELS[p.category]}</span></div><h3><Link href={p.path}>{p.name}</Link></h3><p className="sd-card-summary">{p.summary||`Explore ${p.provider_name} ${p.name}, specifications and hosting terms.`}</p><p className="sd-spec">{p.vcpu??'?'} vCPU · {p.ram_gb??'?'} GB RAM · {p.storage_gb??'?'} GB {p.storage_type==='unknown'?'storage':p.storage_type.toUpperCase()}</p>{p.category==='gpu'&&<p className="sd-spec">{p.gpu_count??'?'} × {p.gpu_model||'GPU'} · {p.vram_gb??'?'} GB VRAM per GPU</p>}<ProductPrice product={p}/><div className="sd-card-actions"><Link href={p.path} className="sf-button sf-button-primary">View details →</Link>{<label className="sd-compare-check"><input type="checkbox" aria-label={`Compare ${p.provider_name} ${p.name}`} checked={selected.includes(p.id)} disabled={selected.length>=4&&!selected.includes(p.id)} onChange={()=>onSelect(p.id)}/> Compare</label>}</div></article>)}</div>;
}
