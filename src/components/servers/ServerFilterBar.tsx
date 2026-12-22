import { LayoutGrid, List } from "lucide-react";
import BrandSelect from "@/components/BrandSelect";
import type { DirectoryProvider } from "@/lib/servers/directory";
import type { DirectoryQuery } from "@/lib/servers/directorySearch";

const MANAGEMENT_OPTIONS=[{value:"any",label:"All"},{value:"managed",label:"Managed"},{value:"self_managed",label:"Self-managed"}];
const RAM_OPTIONS=[{value:"0",label:"Any"},{value:"4",label:"4 GB+"},{value:"8",label:"8 GB+"},{value:"16",label:"16 GB+"},{value:"32",label:"32 GB+"}];
const BUDGET_OPTIONS=[{value:"",label:"Any"},{value:"10",label:"$10/mo"},{value:"20",label:"$20/mo"},{value:"50",label:"$50/mo"},{value:"100",label:"$100/mo"}];
const SORT_OPTIONS=[{value:"match",label:"Best match"},{value:"cost",label:"Price Low to High"}];

/** Structured filters that compose directly into the native search query (no AI involved) --
 * a friendlier alternative to typing "managed 8GB RAM under $20/month" by hand. Uses
 * BrandSelect instead of a native <select>, whose open option list renders in OS colors
 * (the off-brand blue highlight) no matter what CSS targets the closed control. */
export default function ServerFilterBar({query,providers,onChange,view,onViewChange}:{query:DirectoryQuery;providers:DirectoryProvider[];onChange:(patch:Partial<DirectoryQuery>)=>void;view:"grid"|"list";onViewChange:(view:"grid"|"list")=>void}) {
  const providerOptions=[{value:"",label:"All"},...providers.map((p)=>({value:p.slug,label:p.name}))];
  return <div className="sd-filter-bar">
    <div className="sd-filter-fields">
      <label>Provider: <BrandSelect compact value={query.provider} onChange={(v)=>onChange({provider:v,page:1})} options={providerOptions}/></label>
      <label>Management: <BrandSelect compact value={query.management} onChange={(v)=>onChange({management:v as DirectoryQuery["management"],page:1})} options={MANAGEMENT_OPTIONS}/></label>
      <label>RAM: <BrandSelect compact value={String(query.minRam)} onChange={(v)=>onChange({minRam:Number(v),page:1})} options={RAM_OPTIONS}/></label>
      <label>Max Budget: <BrandSelect compact value={query.maxBudget} onChange={(v)=>onChange({maxBudget:v,page:1})} options={BUDGET_OPTIONS}/></label>
    </div>
    <div className="sd-filter-right">
      <label className="sd-filter-sort">Sort: <BrandSelect compact value={query.sort} onChange={(v)=>onChange({sort:v as DirectoryQuery["sort"]})} options={SORT_OPTIONS}/></label>
      <div className="sd-view-toggle">
        <button type="button" aria-label="Grid view" aria-pressed={view==="grid"} className={view==="grid"?"active":""} onClick={()=>onViewChange("grid")}><LayoutGrid size={15}/></button>
        <button type="button" aria-label="List view" aria-pressed={view==="list"} className={view==="list"?"active":""} onClick={()=>onViewChange("list")}><List size={15}/></button>
      </div>
    </div>
  </div>;
}
