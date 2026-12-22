import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, TriangleAlert, Plus, Minus, ArrowUpRight, Star } from "lucide-react";
import SafeImage from "@/components/SafeImage";
import { directoryProduct, directorySnapshot } from "@/lib/servers/directory";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/servers/editorial";
import ServerFaqSection from "@/components/servers/ServerFaqSection";
import DirectoryCards, { ProductPrice, ProductCompare } from "@/components/servers/DirectoryCards";
import { shortValue } from "@/lib/servers/format";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import ServerSplitList from "@/components/servers/ServerSplitList";
import TechSpecsTable from "@/components/servers/TechSpecsTable";
import SpecGrid from "@/components/servers/SpecGrid";
export const dynamic="force-dynamic";
type Props={params:Promise<{providerSlug:string;planSlug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {providerSlug,planSlug}=await params;const p=await directoryProduct(providerSlug,planSlug);return p?{title:`${p.provider_name} ${p.name} — Details & Pricing`,description:p.content.summary||p.description.slice(0,155),alternates:{canonical:`/servers/plans/${providerSlug}/${planSlug}`}}:{};}
export default async function PlanPage({params}:Props){
  const {providerSlug,planSlug}=await params;if(providerSlug.length>200||planSlug.length>200)notFound();
  const p=await directoryProduct(providerSlug,planSlug);if(!p)notFound();
  const {products}=await directorySnapshot();
  const doc=products.find(v=>v.id===p.id);
  const fact=(re:RegExp)=>p.content.facts.find((f:{label:string;value:string})=>re.test(f.label));
  const plain=(v?:string)=>v?.replace(/\s*\badvertised\b/gi,'').trim();
  const bandwidthFact=fact(/transfer|bandwidth/i),cpuFamilyFact=fact(/cpu family/i),networkPortFact=fact(/network port/i);
  const specs=[
    {label:'vCPU',value:p.vcpu?`${p.vcpu} vCPU`:'—',caption:cpuFamilyFact?.value},
    {label:'RAM',value:p.ram_gb?`${p.ram_gb} GB RAM`:'—'},
    {label:'Storage',value:p.storage_gb?`${p.storage_gb} GB ${p.storage_type==='unknown'?'':p.storage_type.toUpperCase()}`.trim():'—'},
    ...(p.category==='gpu'
      ?[{label:'GPU',value:p.gpu_model?`${p.gpu_count??'?'} × ${p.gpu_model}`:'—'},{label:'VRAM per GPU',value:p.vram_gb?`${p.vram_gb} GB VRAM`:'—'}]
      :bandwidthFact?[{label:'Bandwidth',value:shortValue(bandwidthFact.value)?`${shortValue(bandwidthFact.value)} Bandwidth`:'—',caption:plain(networkPortFact?.value)}]:[]),
  ];
  const excluded=new Set([bandwidthFact,cpuFamilyFact,networkPortFact].filter(Boolean));
  const techRows:[string,string][]=[['Management',p.management.replaceAll('_',' ')],...p.content.facts.filter((f:{label:string;value:string})=>!excluded.has(f)).map((f:{label:string;value:string})=>[f.label,plain(f.value)!] as [string,string])];
  return <>
    <ServerQuickSearch backTo={{path:`/servers/providers/${providerSlug}`,label:p.provider_name}} showHome homeSide="right"/>
    <section className="sd-hero-detail">
      <div className="sd-hero-identity">
        {doc?.logo_url?<SafeImage src={doc.logo_url} alt={`${p.provider_name} logo`} width={56} height={56} className="sd-hero-logo"/>:<span className="sd-provider-initial sd-hero-logo">{p.provider_name[0]}</span>}
        <div><div className="sd-hero-title-row"><h1>{p.name}</h1><span className="sd-hero-badge">{CATEGORY_LABELS[p.category as ProductCategory]}</span></div>
        <p className="sd-hero-by"><span>by {p.provider_name}</span>{p.content.rating!==null&&<><span aria-hidden>·</span><span className="sd-hero-rating"><Star size={16} fill="currentColor"/><strong>{p.content.rating.toFixed(1)}</strong></span></>}</p></div>
        {p.content.summary&&<p className="sd-hero-summary">{p.content.summary}</p>}
      </div>
      <div className="sd-hero-price">{doc&&<ProductPrice product={doc} detailed/>}<div className="sd-detail-actions"><Link className="sf-button sf-button-primary sd-cta-large" href={`/servers/visit/${p.id}`} rel="sponsored nofollow">Visit Provider <ArrowUpRight size={18}/></Link>{doc&&<ProductCompare product={doc} large/>}</div></div>
    </section>
    <p className="sd-section-label">Hardware specifications</p>
    <SpecGrid items={specs}/>
    <ServerSplitList title="Best For & Limitations" leftLabel="Best For" leftItems={p.content.best_for} leftIcon={Check} leftClass="sd-check-list" rightLabel="Limitations" rightItems={p.content.limitations} rightIcon={TriangleAlert} rightClass="sd-warn-list"/>
    <TechSpecsTable rows={techRows}/>
    <ServerSplitList title="Pros & Cons" leftLabel="Pros" leftItems={p.content.pros} leftIcon={Plus} leftClass="sd-check-list" rightLabel="Cons" rightItems={p.content.cons} rightIcon={Minus} rightClass="sd-minus-list"/>
    <section className="sd-results"><div className="sd-results-heading"><h2>Similar Plans to Compare</h2></div><DirectoryCards products={products.filter(v=>v.id!==p.id&&v.category===p.category).slice(0,3)}/></section>
    <ServerFaqSection faqs={p.content.faqs} heading="Frequently Asked Questions"/>
    <p className="sd-disclosure">We may earn a commission through our links. Specifications do not establish measured performance or model compatibility. Confirm the price and terms before purchasing.</p>
  </>;
}
