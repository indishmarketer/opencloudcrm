import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { directoryProduct, directorySnapshot } from "@/lib/servers/directory";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/servers/editorial";
import DirectoryArticle from "@/components/servers/DirectoryArticle";
import DirectoryCards, { ProductPrice, ProductPricingNotes, ProductCompare } from "@/components/servers/DirectoryCards";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import SpecGrid from "@/components/servers/SpecGrid";
export const dynamic="force-dynamic";
type Props={params:Promise<{providerSlug:string;planSlug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {providerSlug,planSlug}=await params;const p=await directoryProduct(providerSlug,planSlug);return p?{title:`${p.provider_name} ${p.name} — Details & Pricing`,description:p.content.summary||p.description.slice(0,155),alternates:{canonical:`/servers/plans/${providerSlug}/${planSlug}`}}:{};}
export default async function PlanPage({params}:Props){
  const {providerSlug,planSlug}=await params;if(providerSlug.length>200||planSlug.length>200)notFound();
  const p=await directoryProduct(providerSlug,planSlug);if(!p)notFound();
  const {products}=await directorySnapshot();
  const doc=products.find(v=>v.id===p.id);
  const specs:[string,string][]=[['vCPU',String(p.vcpu??'Not specified')],['RAM',p.ram_gb?`${p.ram_gb} GB`:'Not specified'],['Storage',p.storage_gb?`${p.storage_gb} GB ${p.storage_type}`:'Not specified'],['Management',p.management.replaceAll('_',' ')],...(p.category==='gpu'?[['GPU',`${p.gpu_count??'?'} × ${p.gpu_model??'Not specified'}`],['VRAM per GPU',`${p.vram_gb??'?'} GB`]] as [string,string][]:[])];
  const facts:[string,string][]=p.content.facts.map((f:{label:string;value:string})=>[f.label,f.value]);
  const sameProvider=products.filter(v=>v.provider_slug===providerSlug).sort((a,b)=>a.id-b.id);
  const idx=sameProvider.findIndex(v=>v.id===p.id);
  const hop=(product?:typeof sameProvider[number])=>product?{path:product.path,label:`${product.provider_name} ${product.name}`}:null;
  const prev=sameProvider.length>1?hop(idx>0?sameProvider[idx-1]:sameProvider[sameProvider.length-1]):null;
  const next=sameProvider.length>1?hop(idx<sameProvider.length-1?sameProvider[idx+1]:sameProvider[0]):null;
  return <>
    <ServerQuickSearch prev={prev} next={next}/>
    <header className="sf-page-heading"><p className="sf-eyebrow">{p.provider_name} · {CATEGORY_LABELS[p.category as ProductCategory]}</p><h1>{p.name}</h1>{p.content.summary&&<p>{p.content.summary}</p>}</header>
    <section className="sd-detail-price">{doc&&<ProductPrice product={doc}/>}<div className="sd-detail-actions"><Link className="sf-button sf-button-primary sd-cta-large" href={`/servers/visit/${p.id}`} rel="sponsored nofollow">Visit provider →</Link>{doc&&<ProductCompare product={doc}/>}</div></section>
    <SpecGrid items={[...specs,...facts]}/>
    <DirectoryArticle content={p.content} description={p.description}/>
    {doc&&<ProductPricingNotes product={doc}/>}
    <section className="sd-cta-repeat"><h2>Ready to get started?</h2><Link className="sf-button sf-button-primary sd-cta-large" href={`/servers/visit/${p.id}`} rel="sponsored nofollow">Visit provider →</Link></section>
    <section className="sd-results"><h2>More {CATEGORY_LABELS[p.category as ProductCategory]} products</h2><DirectoryCards products={products.filter(v=>v.id!==p.id&&v.category===p.category).slice(0,3)}/></section>
    <p className="sd-disclosure">We may earn a commission through our links. Specifications do not establish measured performance or model compatibility. Confirm the price and terms before purchasing.</p>
  </>;
}
