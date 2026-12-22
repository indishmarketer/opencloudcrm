import Link from "next/link";
import { comparisonRows } from "@/lib/servers/comparison";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { ProductPrice } from "@/components/servers/DirectoryCards";

/** The side-by-side table shared by the shareable /servers/compare/[slug] page. */
export default function ServerComparison({ chosen }: { chosen: DirectoryProduct[] }) {
  return <div className="sd-comparison"><table><caption>Selected hosting products</caption>
    <thead><tr><th scope="col">Product</th>{chosen.map(p=><th scope="col" key={p.id}><Link href={p.path}>{p.provider_name} {p.name}</Link></th>)}</tr></thead>
    <tbody><tr><th scope="row">Recorded price</th>{chosen.map(p=><td key={p.id}><ProductPrice product={p}/></td>)}</tr>
      {comparisonRows(chosen).map(({label,values})=><tr key={label}><th scope="row">{label}</th>{values.map((value,i)=><td key={chosen[i].id}>{value}</td>)}</tr>)}
      <tr><th scope="row">Pricing terms</th>{chosen.map(p=><td key={p.id}>{p.price?.terms||'Not specified'}</td>)}</tr>
      <tr><th scope="row">More details</th>{chosen.map(p=><td key={p.id}><Link href={p.path}>Read product details →</Link></td>)}</tr>
      <tr><th scope="row">Provider</th>{chosen.map(p=><td key={p.id}><Link className="sf-button sf-button-primary" href={`/servers/visit/${p.id}`} rel="sponsored nofollow">Visit provider →</Link></td>)}</tr>
    </tbody></table><p className="sd-disclosure">Monthly equivalents can require an upfront payment. Promotions, renewal charges, taxes and optional licences differ. Confirm the final price and application requirements with the provider. We may earn a commission through our links.</p>
  </div>;
}
