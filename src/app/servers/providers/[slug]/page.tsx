import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { directoryProvider, directorySnapshot } from "@/lib/servers/directory";
import DirectoryArticle from "@/components/servers/DirectoryArticle";
import DirectoryCards from "@/components/servers/DirectoryCards";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {slug}=await params;const p=await directoryProvider(slug);return p?{title:`${p.name} Hosting Products`,description:p.content.summary||p.description.slice(0,155),alternates:{canonical:`/servers/providers/${slug}`}}:{};}
export default async function ProviderPage({params}:Props){const {slug}=await params;if(slug.length>200)notFound();const p=await directoryProvider(slug);if(!p)notFound();const {products}=await directorySnapshot();return <><Link href="/servers" className="sf-back-link">← All servers</Link><header className="sf-page-heading"><p className="sf-eyebrow">Listed partner</p><h1>{p.name}</h1>{p.content.summary&&<p>{p.content.summary}</p>}</header><DirectoryArticle content={p.content} description={p.description}/><section className="sd-results"><h2>Hosting products from {p.name}</h2><DirectoryCards products={products.filter(v=>v.provider_id===p.id)}/></section><p className="sd-disclosure">We may earn a commission through provider links. <Link href="/servers/methodology">How we compare</Link></p></>;}
