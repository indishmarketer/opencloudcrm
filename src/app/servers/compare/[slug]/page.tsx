import SkyBackdrop from "@/components/SkyBackdrop";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { directorySnapshot } from "@/lib/servers/directory";
import { compareSlug, productsFromCompareSlug } from "@/lib/servers/comparison";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import ServerComparison from "@/components/servers/ServerComparison";
import ShareButton from "@/components/servers/ShareButton";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { fitTitle, planFullName, seoTitle } from "@/lib/seoTitle";
import { metaFromDescription } from "@/lib/directoryFields";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
async function load(slug:string){
  if(slug.length>600)return null;
  const {products}=await directorySnapshot();
  const chosen=productsFromCompareSlug(slug,products);
  return chosen.length>=2?chosen:null;
}
const names=(c:{provider_name:string;name:string}[])=>c.map(p=>planFullName(p.provider_name,p.name));
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {slug}=await params;const chosen=await load(slug);if(!chosen)return {};
  const title=`${names(chosen).join(" vs ")}: Price & Specs Compared`;
  const description=metaFromDescription(`Compare ${names(chosen).join(", ")} side by side: price, renewal, vCPU, RAM, storage and management.`);
  // Search title: the most descriptive wording that fits; plans from one
  // provider name it once ("DigiRDP: A vs B") before giving up on fitting.
  const provider=chosen.every(p=>p.provider_name===chosen[0].provider_name)?chosen[0].provider_name:"";
  const vs=names(chosen).join(" vs ");
  const short=(n:string)=>n.toLowerCase().startsWith(provider.toLowerCase())?n.slice(provider.length).trim():n;
  // Last resort drops spec tails ("/ 80 GB VRAM", "(Managed)"); the page shows them.
  const compact=(n:string)=>n.replace(/\s*\/.*$/,"").replace(/\s*\([^)]*\)/g,"").trim();
  const metaTitle=fitTitle(title,`${vs} Compared`,vs,
    ...(provider?[`${provider}: ${chosen.map(p=>short(p.name)).join(" vs ")}`]:[]),
    names(chosen).map(compact).join(" vs "),
    ...(provider?[`${provider}: ${chosen.map(p=>compact(short(p.name))).join(" vs ")}`]:[]));
  const url=`/servers/compare/${compareSlug(chosen)}`;
  return {title:seoTitle(metaTitle),description,alternates:{canonical:url},openGraph:{type:"website",title,description,url},twitter:{card:"summary_large_image",title,description}};
}
export default async function ComparePage({params}:Props){
  const {slug}=await params;const chosen=await load(slug);if(!chosen)notFound();
  const canonical=compareSlug(chosen);if(canonical!==slug)permanentRedirect(`/servers/compare/${canonical}`);
  const path=`/servers/compare/${canonical}`;const title=names(chosen).join(" vs ");
  const jsonLd={"@context":"https://schema.org","@type":"ItemList",name:title,url:`${SITE_URL}${path}`,numberOfItems:chosen.length,
    itemListElement:chosen.map((p,i)=>({"@type":"ListItem",position:i+1,url:`${SITE_URL}${p.path}`,name:planFullName(p.provider_name,p.name)}))};
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(jsonLd)}}/>
    <ServerQuickSearch showHome/>
    <header className="sf-page-heading sd-compare-heading sky-panel"><SkyBackdrop /><h1>{title}</h1><p>Price, renewal, resources and management compared side by side.</p><div className="sd-compare-share"><ShareButton path={path} title={`${title}: compared`}/></div></header>
    <ServerComparison chosen={chosen}/>
  </>;
}
