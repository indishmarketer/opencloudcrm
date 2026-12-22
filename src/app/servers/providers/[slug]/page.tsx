import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ArrowUpRight } from "lucide-react";
import SafeImage from "@/components/SafeImage";
import { directoryProvider, directorySnapshot, directoryProviders } from "@/lib/servers/directory";
import ServerFaqSection from "@/components/servers/ServerFaqSection";
import ProviderCards from "@/components/servers/ProviderCards";
import ProviderPlansSection from "@/components/servers/ProviderPlansSection";
import ProviderHighlights from "@/components/servers/ProviderHighlights";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import { formatMoney } from "@/lib/servers/pricing";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {slug}=await params;const p=await directoryProvider(slug);return p?{title:`${p.name} Hosting Products`,description:p.content.summary||p.description.slice(0,155),alternates:{canonical:`/servers/providers/${slug}`}}:{};}
export default async function ProviderPage({params}:Props){
  const {slug}=await params;if(slug.length>200)notFound();
  const p=await directoryProvider(slug);if(!p)notFound();
  const [{products},providers]=await Promise.all([directorySnapshot(),directoryProviders()]);
  const own=products.filter(v=>v.provider_id===p.id);
  const meta=providers.find(v=>v.id===p.id);
  const lastChecked=own.map(v=>Date.parse(v.price?.checked_at??'')).filter(Number.isFinite).sort((a,b)=>b-a)[0];
  const otherProviders=providers.filter(v=>v.id!==p.id);
  return <>
    <ServerQuickSearch backLink={{path:'/servers',label:'All Servers'}} showHome/>
    <section className="sd-provider-hero">
      <div className="sd-provider-hero-identity">
        {p.logo_url?<SafeImage src={p.logo_url} alt={`${p.name} logo`} width={64} height={64} className="sd-provider-hero-logo"/>:<span className="sd-provider-initial">{p.name[0]}</span>}
        <div><div className="sd-hero-title-row"><h1>{p.name}</h1><span className="sd-hero-badge">{meta?.categories[0]?`${CATEGORY_LABELS[meta.categories[0]]} Provider`:'Hosting provider'}</span></div>
        {p.content.summary&&<p>{p.content.summary}</p>}
        <div className="sd-provider-pills">
          <span>{own.length} {own.length===1?'Plan':'Plans'}</span>
          {meta?.starting_price&&<span>From {formatMoney(meta.starting_price.amount,meta.starting_price.currency)}/{meta.starting_price.period==='month'?'mo':'hr'}</span>}
          {meta?.management_summary&&<span>{meta.management_summary}</span>}
          {p.content.regions.length>0&&<span>{p.content.regions.join(' · ')}</span>}
        </div></div>
      </div>
      <div className="sd-provider-hero-cta"><a className="sf-button sf-button-primary sd-cta-large" href={`/servers/visit-provider/${p.id}`} rel="sponsored nofollow" target="_blank">Visit {p.name} <ArrowUpRight size={18}/></a>{Number.isFinite(lastChecked)&&<p className="sd-renewal-note"><CheckCircle2 size={13}/> Pricing verified {new Date(lastChecked).toLocaleDateString('en-US',{month:'short',year:'numeric'})}</p>}</div>
    </section>
    <h2 className="sd-plans-heading">{p.name} {own.length&&own.every(v=>v.category===own[0].category)?`${CATEGORY_LABELS[own[0].category]} `:''}Plans ({own.length})</h2>
    <ProviderPlansSection products={own}/>
    <ProviderHighlights name={p.name} items={p.content.highlights}/>
    <ServerFaqSection faqs={p.content.faqs} heading="Questions & Answers"/>
    {otherProviders.length>0&&<section className="sd-results"><h2>Explore Other Providers</h2><ProviderCards providers={otherProviders.slice(0,1)} trailing={<Link href="/servers/providers" className="sd-provider-card sd-provider-viewall">Browse All Providers →<span>Compare every verified hosting provider.</span></Link>}/></section>}
    <p className="sd-disclosure">We may earn a commission through provider links.</p>
  </>;
}
