"use client";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import { formatMoney } from "@/lib/servers/pricing";
import { useServerShortlist } from "@/components/servers/ServerShortlist";
export function ProductPrice({product}:{product:DirectoryProduct}) {
  const p=product.price;
  if(!p || p.amount===null)return <p className="sd-price sd-muted">Price not listed</p>;
  const checked=Date.parse(p.checked_at??'');
  const hasOffer=p.renewal!==null&&p.renewal!==p.amount;
  const hasDetails=p.commitment_months!==null||p.upfront!==null||p.renewal!==null||p.terms||p.source_url;
  return <div className="sd-price-block">
    <div className="sd-price-row"><p className="sd-price">{formatMoney(p.amount,p.currency)}<span> / {p.period}</span></p>{hasOffer&&<span className="sd-offer-badge">Intro offer</span>}</div>
    {hasDetails&&<details className="sd-price-details"><summary>Pricing details</summary>
      {(p.commitment_months!==null||p.upfront!==null)&&<p className="sd-muted">{p.commitment_months!==null?`${p.commitment_months}-month commitment`:''}{p.upfront!==null?`${p.commitment_months!==null?' · ':''}${formatMoney(p.upfront,p.currency)} upfront`:''}</p>}
      {p.renewal!==null&&<p className="sd-muted">Renews at {formatMoney(p.renewal,p.currency)} / {p.period}</p>}
      {p.terms&&<p className="sd-muted">{p.terms}</p>}
      <p className="sd-muted">{Number.isFinite(checked)?`Checked ${new Date(checked).toISOString().slice(0,10)} · confirm current price`:'Price not verified'}</p>
      {p.source_url&&<a href={p.source_url} target="_blank" rel="noopener noreferrer">Pricing reference ↗</a>}
    </details>}
  </div>;
}
export function ProductCompare({product}:{product:DirectoryProduct}) {
  const {ids,toggle}=useServerShortlist();
  return <label className="sd-compare-check"><input type="checkbox" aria-label={`Compare ${product.provider_name} ${product.name}`} checked={ids.includes(product.id)} disabled={ids.length>=4&&!ids.includes(product.id)} onChange={()=>toggle(product.id)}/> Compare</label>;
}
export default function DirectoryCards({products}:{products:DirectoryProduct[]}) {
  const {ids:selected,toggle:onSelect}=useServerShortlist();
  return <div className="sd-grid">{products.map(p=><article key={p.id} className="sd-card"><div className="sd-card-provider">{p.logo_url&&<SafeImage src={p.logo_url} alt={`${p.provider_name} logo`} width={40} height={40}/>}<Link href={`/servers/providers/${p.provider_slug}`}>{p.provider_name}</Link><span>{CATEGORY_LABELS[p.category]}</span></div><h3><Link href={p.path}>{p.name}</Link></h3><p className="sd-card-summary">{p.summary||`Explore ${p.provider_name} ${p.name}, specifications and hosting terms.`}</p><p className="sd-spec">{p.vcpu??'?'} vCPU · {p.ram_gb??'?'} GB RAM · {p.storage_gb??'?'} GB {p.storage_type==='unknown'?'storage':p.storage_type.toUpperCase()}</p>{p.category==='gpu'&&<p className="sd-spec">{p.gpu_count??'?'} × {p.gpu_model||'GPU'} · {p.vram_gb??'?'} GB VRAM per GPU</p>}<ProductPrice product={p}/><div className="sd-card-actions"><Link href={p.path} className="sf-button sf-button-primary">View details →</Link>{<label className="sd-compare-check"><input type="checkbox" aria-label={`Compare ${p.provider_name} ${p.name}`} checked={selected.includes(p.id)} disabled={selected.length>=4&&!selected.includes(p.id)} onChange={()=>onSelect(p.id)}/> Compare</label>}</div></article>)}</div>;
}
