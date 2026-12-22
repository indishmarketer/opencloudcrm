"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import ServerAdminNav from "@/components/servers/admin/ServerAdminNav";
import type { Catalog } from "@/lib/servers/schemas";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";

const button='inline-flex items-center justify-center rounded-lg border border-line px-4 py-2 text-sm hover:border-accent';
export default function ConsoleServerCatalog() {
  const [catalog,setCatalog]=useState<Catalog>({providers:[],plans:[],offers:[]});
  const [selected,setSelected]=useState<number|null>(null),[q,setQ]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('');
  useEffect(()=>{const controller=new AbortController();void fetch('/api/console/servers',{cache:'no-store',signal:controller.signal}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error);setCatalog(b);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[]);
  const provider=catalog.providers.find(p=>p.id===selected);
  const products=catalog.plans.filter(p=>p.provider_id===selected);
  return <div className="space-y-7"><ServerAdminNav/>
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-display text-3xl font-semibold">{provider?provider.name:'Hosting providers'}</h1><p className="mt-2 text-sm text-ink-soft">{provider?'Manage this provider’s products, content and manual prices.':'Add a provider, then open it to manage its products.'}</p></div>{provider?<Link className={button} href={`/console/servers/edit/providers/${provider.id}`}>Edit provider</Link>:<Link className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-on" href="/console/servers/edit/providers/new">Add provider</Link>}</header>
    {error&&<p role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm">{error}</p>}
    {loading?<p role="status" className="py-8 text-sm text-ink-soft">Loading providers…</p>:provider?<>
      <button className="text-sm text-ink-soft underline" onClick={()=>setSelected(null)}>← All providers</button>
      <section className="overflow-hidden rounded-2xl border border-line bg-white"><div className="flex items-center justify-between gap-4 border-b border-line p-5"><div><h2 className="font-semibold">Products</h2><p className="mt-1 text-xs text-ink-soft">Prices are entered directly inside each product.</p></div><Link className={button} href={`/console/servers/edit/plans/new?provider=${provider.id}`}>Add product</Link></div>
        {products.length?<ul className="divide-y divide-line">{products.map(product=><li key={product.id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div><Link className="font-semibold hover:underline" href={`/console/servers/edit/plans/${product.id}`}>{product.name}</Link><p className="mt-1 text-xs text-ink-soft">{CATEGORY_LABELS[product.category]} · <span className="capitalize">{product.status}</span>{product.content?.manual_price?.amount!==null&&product.content?.manual_price?.amount!==undefined?` · ${product.content.manual_price.currency} ${product.content.manual_price.amount}/${product.content.manual_price.period}`:' · Price not listed'}</p></div><Link className={button} href={`/console/servers/edit/plans/${product.id}`}>Edit product</Link></li>)}</ul>:<p className="p-8 text-sm text-ink-soft">No products yet. Add your first VPS, GPU or cloud hosting product.</p>}
      </section>
    </>:<><label className="block max-w-md text-sm">Find a provider<input className="mt-2 w-full rounded-lg border border-line bg-paper p-3" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by name"/></label><div className="grid gap-4 sm:grid-cols-2">{catalog.providers.filter(p=>p.name.toLowerCase().includes(q.toLowerCase())).map(p=><button key={p.id} onClick={()=>setSelected(p.id)} className="flex items-center gap-4 rounded-2xl border border-line p-6 bg-white text-left transition-colors hover:border-accent">{p.logo_url?<SafeImage src={p.logo_url} alt="" width={48} height={48} className="h-12 w-12 object-contain"/>:<span className="flex h-12 w-12 items-center justify-center rounded-xl bg-paper-soft font-display text-xl">{p.name[0]}</span>}<span className="min-w-0 flex-1"><span className="block font-display text-lg font-semibold">{p.name}</span><span className="mt-1 block text-xs text-ink-soft">{p.plan_count} products · <span className="capitalize">{p.status}</span></span></span><span aria-hidden>→</span></button>)}</div>{!catalog.providers.length&&<p className="rounded-xl border border-line p-8 bg-white text-sm text-ink-soft">Add your first provider to start the directory. You can save it as a draft.</p>}</>}
  </div>;
}
