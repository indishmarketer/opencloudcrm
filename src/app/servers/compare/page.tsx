import type { Metadata } from "next";
import Link from "next/link";
import { directorySnapshot } from "@/lib/servers/directory";
import { comparisonIds, comparisonRows } from "@/lib/servers/comparison";
import { ProductPrice } from "@/components/servers/DirectoryCards";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Compare Hosting Products",robots:{index:false,follow:false},alternates:{canonical:"/servers/compare"}};
export default async function Page({searchParams}:{searchParams:Promise<{products?:string}>}) {
  const params=await searchParams;
  const ids=comparisonIds(params.products??'');
  const {products}=await directorySnapshot();
  const chosen=ids.flatMap(id=>{const product=products.find(v=>v.id===id);return product?[product]:[];});
  return <><ServerQuickSearch/><Link href="/servers" className="sf-back-link">← Directory</Link>
    <header className="sf-page-heading"><h1>Compare your shortlist</h1><p>Compare up to four products across providers. Check billing commitments as well as resources.</p></header>
    {chosen.length?<div className="sd-comparison"><table><caption>Selected hosting products</caption>
      <thead><tr><th scope="col">Product</th>{chosen.map(p=><th scope="col" key={p.id}><Link href={p.path}>{p.provider_name} {p.name}</Link></th>)}</tr></thead>
      <tbody><tr><th scope="row">Recorded price</th>{chosen.map(p=><td key={p.id}><ProductPrice product={p}/></td>)}</tr>
        {comparisonRows(chosen).map(({label,values})=><tr key={label}><th scope="row">{label}</th>{values.map((value,i)=><td key={chosen[i].id}>{value}</td>)}</tr>)}
        <tr><th scope="row">Pricing terms</th>{chosen.map(p=><td key={p.id}>{p.price?.terms||'Not specified'}</td>)}</tr>
        <tr><th scope="row">More details</th>{chosen.map(p=><td key={p.id}><Link href={p.path}>Read product details →</Link></td>)}</tr>
        <tr><th scope="row">Provider</th>{chosen.map(p=><td key={p.id}><Link className="sf-button sf-button-primary" href={`/servers/visit/${p.id}`} rel="sponsored nofollow">Visit provider →</Link></td>)}</tr>
      </tbody></table><p className="sd-disclosure">Monthly equivalents can require an upfront payment. Promotions, renewal charges, taxes and optional licences differ. Confirm the final price and application requirements with the provider. We may earn a commission through our links.</p>
    </div>:<p className="sf-notice">Choose up to four products in the directory to compare them. Unpublished or removed products are excluded.</p>}
  </>;
}
