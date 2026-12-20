"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ServerCatalogEditor from "@/components/servers/admin/ServerCatalogEditor";
import type { Catalog } from "@/lib/servers/schemas";

export default function ServerRecordPage({entity,id,parentId}:{entity:'providers'|'plans';id:number|null;parentId?:number}) {
  const router=useRouter();
  const [catalog,setCatalog]=useState<Catalog|null>(null),[owner,setOwner]=useState(false),[error,setError]=useState('');
  useEffect(()=>{const controller=new AbortController();void fetch('/api/console/servers',{signal:controller.signal,cache:'no-store'}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error);setCatalog(b);setOwner(b.isOwner);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[]);
  const row=catalog?.[entity].find(record=>record.id===id)??null;
  return <div className="space-y-6"><Link href="/console/servers" className="text-sm text-ink-soft">← Providers</Link>{error?<p role="alert">{error}</p>:!catalog?<p role="status">Loading editor…</p>:id&&!row?<p>This record was not found.</p>:<ServerCatalogEditor standalone entity={entity} row={row} parentId={parentId} catalog={catalog} isOwner={owner} onClose={()=>router.push('/console/servers')} onSaved={async()=>{router.push('/console/servers');router.refresh();}}/>}</div>;
}
