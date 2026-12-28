import SkyBackdrop from "@/components/SkyBackdrop";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { directorySnapshot } from "@/lib/servers/directory";
import { comparisonIds, compareSlug } from "@/lib/servers/comparison";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import ServerComparison from "@/components/servers/ServerComparison";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Compare Hosting Products",robots:{index:false,follow:true},alternates:{canonical:"/servers/compare"}};
/** Shortlist entry point (?products=1,2). Two or more valid products redirect to the
 * readable, indexable, shareable /servers/compare/<a>-vs-<b> address. */
export default async function Page({searchParams}:{searchParams:Promise<{products?:string}>}) {
  const params=await searchParams;
  const ids=comparisonIds(params.products??'');
  const {products}=await directorySnapshot();
  const chosen=ids.flatMap(id=>{const product=products.find(v=>v.id===id);return product?[product]:[];});
  if(chosen.length>=2) redirect(`/servers/compare/${compareSlug(chosen)}`);
  return <><ServerQuickSearch showHome/>
    <header className="sf-page-heading sky-panel"><SkyBackdrop /><h1>Compare your shortlist</h1><p>Compare up to four products across providers. Check billing commitments as well as resources.</p></header>
    {chosen.length?<><p className="sf-notice">Add at least one more product to compare it side by side.</p><ServerComparison chosen={chosen}/></>:<p className="sf-notice">Choose two to four products in the directory to compare them.</p>}
  </>;
}
