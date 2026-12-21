import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { directoryProvider, directorySnapshot, directoryProviders } from "@/lib/servers/directory";
import DirectoryArticle from "@/components/servers/DirectoryArticle";
import DirectoryCards from "@/components/servers/DirectoryCards";
import ProviderCards from "@/components/servers/ProviderCards";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {slug}=await params;const p=await directoryProvider(slug);return p?{title:`${p.name} Hosting Products`,description:p.content.summary||p.description.slice(0,155),alternates:{canonical:`/servers/providers/${slug}`}}:{};}
export default async function ProviderPage({params}:Props){const {slug}=await params;if(slug.length>200)notFound();const p=await directoryProvider(slug);if(!p)notFound();const [{products},providers]=await Promise.all([directorySnapshot(),directoryProviders()]);const own=products.filter(v=>v.provider_id===p.id);return <><ServerQuickSearch/><Link href="/servers" className="sf-back-link">← All servers</Link><header className="sf-page-heading"><p className="sf-eyebrow">Listed partner</p><h1>{p.name}</h1>{p.content.summary&&<p>{p.content.summary}</p>}</header><DirectoryArticle content={p.content} description={p.description}/><section className="sd-results"><h2>Hosting products from {p.name}</h2><p className="sd-section-intro">Select products to compare, then browse another provider to add more.</p>{Object.entries(CATEGORY_LABELS).map(([category,label])=>{const group=own.filter(v=>v.category===category);return group.length?<section className="sd-product-group" key={category}><h3>{label}</h3><DirectoryCards products={group}/></section>:null;})}{!own.length&&<p className="sf-notice">Products will appear here when they are published.</p>}</section>{providers.some(v=>v.id!==p.id)&&<section className="sd-results"><h2>Explore other providers</h2><p className="sd-section-intro">Your selected products stay in the comparison tray while you browse.</p><ProviderCards providers={providers.filter(v=>v.id!==p.id)}/></section>}<p className="sd-disclosure">We may earn a commission through provider links.</p></>;}
