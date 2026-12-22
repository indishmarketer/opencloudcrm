"use client";
import { useMemo, useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import DirectoryCards from "@/components/servers/DirectoryCards";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/servers/editorial";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
const SORT_OPTIONS=[{value:"match",label:"Best match"},{value:"cost",label:"Price Low to High"}];

/** Category + sort for a single provider's own plans. Everything is already fetched
 * server-side, so this filters/sorts in the browser instead of round-tripping the
 * native search API for what's at most a handful of products. */
export default function ProviderPlansSection({products,providerName}:{products:DirectoryProduct[];providerName:string}) {
  const categories=Object.keys(CATEGORY_LABELS) as ProductCategory[];
  const [category,setCategory]=useState<ProductCategory|"all">("all");
  const [sort,setSort]=useState<"match"|"cost">("match");
  const filtered=useMemo(()=>{
    const list=category==="all"?products:products.filter((p)=>p.category===category);
    if(sort!=="cost") return list;
    return [...list].sort((a,b)=>{
      if(!a.price?.amount||!b.price?.amount) return 0;
      return Number(a.price.amount)-Number(b.price.amount);
    });
  },[products,category,sort]);
  if(!products.length) return <p className="sf-notice">Products will appear here when they are published.</p>;
  return <>
    <div className="sd-provider-plan-controls">
      <nav className="sd-categories"><button className={category==="all"?"active":""} onClick={()=>setCategory("all")}>All Categories</button>{categories.map((c)=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{CATEGORY_LABELS[c]}</button>)}</nav>
      <label className="sd-filter-sort">Sort: <BrandSelect compact value={sort} onChange={(v)=>setSort(v as "match"|"cost")} options={SORT_OPTIONS}/></label>
    </div>
    {filtered.length?<DirectoryCards products={filtered}/>:<p className="sf-notice">{providerName} has no {category!=="all"?CATEGORY_LABELS[category as ProductCategory]:""} plans listed in this category yet.</p>}
  </>;
}
