import type { DirectoryProvider } from "@/lib/servers/directory";
import type { DirectoryQuery } from "@/lib/servers/directorySearch";

/** Structured filters that compose directly into the native search query (no AI involved) --
 * a friendlier alternative to typing "managed 8GB RAM under $20/month" by hand. */
export default function ServerFilterBar({query,providers,onChange}:{query:DirectoryQuery;providers:DirectoryProvider[];onChange:(patch:Partial<DirectoryQuery>)=>void}) {
  return <div className="sd-filter-bar">
    <label>Provider<select value={query.provider} onChange={(e)=>onChange({provider:e.target.value,page:1})}><option value="">All</option>{providers.map((p)=><option key={p.slug} value={p.slug}>{p.name}</option>)}</select></label>
    <label>Management<select value={query.management} onChange={(e)=>onChange({management:e.target.value as DirectoryQuery["management"],page:1})}><option value="any">All</option><option value="managed">Managed</option><option value="self_managed">Self-managed</option></select></label>
    <label>RAM<select value={String(query.minRam)} onChange={(e)=>onChange({minRam:Number(e.target.value),page:1})}><option value="0">Any</option><option value="4">4 GB+</option><option value="8">8 GB+</option><option value="16">16 GB+</option><option value="32">32 GB+</option></select></label>
    <label>Max budget<select value={query.maxBudget} onChange={(e)=>onChange({maxBudget:e.target.value,page:1})}><option value="">Any</option><option value="10">$10/mo</option><option value="20">$20/mo</option><option value="50">$50/mo</option><option value="100">$100/mo</option></select></label>
    <label className="sd-filter-sort">Sort<select value={query.sort} onChange={(e)=>onChange({sort:e.target.value as DirectoryQuery["sort"]})}><option value="match">Best match</option><option value="cost">Price: low to high</option></select></label>
  </div>;
}
