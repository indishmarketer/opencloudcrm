"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import Turnstile from "@/components/Turnstile";
import DirectoryCards from "@/components/servers/DirectoryCards";
import ServerExtras from "@/components/servers/ServerExtras";
import ProviderCards from "@/components/servers/ProviderCards";
import ServerFilterBar from "@/components/servers/ServerFilterBar";
import type { DirectoryProvider } from "@/lib/servers/directory";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import type { DirectoryQuery, DirectoryResult } from "@/lib/servers/directorySearch";
import type { ServerFinderContent } from "@/lib/servers/contentSchema";
const SEARCH_EXAMPLES=["cheapest VPS server","I need a GPU server for AI image generation","VPS to host my application","Hostinger KVM 1","managed VPS with 8 GB RAM","server under ₹1500/month","VPS under $20/month","cloud hosting for n8n automations"];
export default function ServerDirectory({initial,initialQuery,content,providers}:{initial:DirectoryResult;initialQuery:DirectoryQuery;content:ServerFinderContent;providers:DirectoryProvider[]}) {
  const [data,setData]=useState(initial),[query,setQuery]=useState(initialQuery),[text,setText]=useState(initialQuery.q),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [challenge,setChallenge]=useState<DirectoryQuery|null>(null),[challengeKey,setChallengeKey]=useState(0);
  const [exampleIndex,setExampleIndex]=useState(0);
  const [view,setView]=useState<"grid"|"list">("grid");
  const current=useRef<AbortController|null>(null),sequence=useRef(0);
  useEffect(()=>()=>current.current?.abort(),[]);
  useEffect(()=>{const id=setInterval(()=>setExampleIndex(i=>(i+1)%SEARCH_EXAMPLES.length),2400);return()=>clearInterval(id);},[]);
  const run=useCallback(async(next:DirectoryQuery,token='')=>{
    current.current?.abort();const controller=new AbortController();current.current=controller;const turn=++sequence.current;
    setBusy(true);setError('');setChallenge(null);setQuery(next);setText(next.q);
    if(!token){const p=new URLSearchParams();if(next.q)p.set('q',next.q);if(next.category!=='all')p.set('category',next.category);if(next.page>1)p.set('page',String(next.page));window.history.replaceState(null,'',`/servers${p.size?'?'+p:''}`);}
    try{const r=await fetch('/api/servers/directory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:next,token}),signal:controller.signal,cache:'no-store'});const b=await r.json();if(!r.ok)throw Error(b.error||'Could not search.');if(turn!==sequence.current)return;setData(b);if(b.needsVerification){setChallengeKey(k=>k+1);setChallenge(next);}}
    catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Could not search.');}finally{if(turn===sequence.current)setBusy(false);}
  },[]);
  const patch=useCallback((p:Partial<DirectoryQuery>)=>void run({...query,...p}),[query,run]);
  const visibleProviders=providers.filter(p=>query.category==='all'||p.categories.includes(query.category));
  const verified=useCallback((token:string)=>{if(challenge&&token&&token!=='turnstile-not-configured')void run(challenge,token);},[challenge,run]);
  const loadMore=useCallback(async()=>{
    const nextPage=query.page+1;setBusy(true);setError('');
    try{const r=await fetch('/api/servers/directory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:{...query,page:nextPage}}),cache:'no-store'});const b=await r.json();if(!r.ok)throw Error(b.error||'Could not load more.');setQuery(q=>({...q,page:nextPage}));setData(d=>({...b,products:[...d.products,...b.products]}));}
    catch(e){setError(e instanceof Error?e.message:'Could not load more.');}finally{setBusy(false);}
  },[query]);
  return <><section className="sf-hero sd-hero"><h1>{content.hero_title}</h1><p className="sf-intro">{content.hero_description}</p><form className="sf-search" role="search" action="/servers" onSubmit={e=>{e.preventDefault();patch({q:text,page:1});}}><label className="sr-only" htmlFor="directory-search">Find a hosting product</label><Search size={22} aria-hidden/><input id="directory-search" name="q" maxLength={200} value={text} onChange={e=>setText(e.target.value)} placeholder={SEARCH_EXAMPLES[exampleIndex]}/><button type="submit">Search →</button></form>
    <nav className="sd-categories" aria-label="Hosting categories"><button className={query.category==='all'?'active':''} onClick={()=>patch({q:'',category:'all',page:1})}>All servers</button>{Object.entries(CATEGORY_LABELS).map(([key,label])=><Link key={key} className={query.category===key?'active':''} href={`/servers/${key}`}>{label}</Link>)}</nav></section>
    {!query.q&&<section className="sd-results" aria-label="Hosting providers"><div className="sd-results-heading"><h2>Explore Providers</h2><Link href="/servers/providers" className="sf-text-link">View all providers →</Link></div>{visibleProviders.length?<ProviderCards providers={visibleProviders.slice(0,2)} trailing={<Link href="/servers/providers" className="sd-provider-card sd-provider-viewall">View All Providers →<span>Browse {providers.length} verified hosting providers.</span></Link>}/>:<p className="sf-notice">Providers will appear here when they are published.</p>}</section>}
    <ServerFilterBar query={query} providers={providers} onChange={patch} view={view} onViewChange={setView}/>
    <section className="sd-results" aria-label="Server products" aria-busy={busy}><div className="sd-results-heading"><h2>{query.q?`Matching Plans (${data.total} results)`:`Explore Server Plans (${data.total} results)`}</h2>{query.q&&<button className="sf-text-link" onClick={()=>patch({q:'',category:'all',page:1})}>Clear search</button>}</div>{error&&<p role="alert" className="sf-notice">{error}</p>}{data.notice&&<p className="sf-notice">{data.notice}</p>}{challenge&&<div className="sd-verification"><p>Complete verification to continue this search.</p><Turnstile key={challengeKey} action="server-search" onToken={verified}/></div>}
    {data.products.length?<DirectoryCards products={data.products} view={view}/>:<div className="sd-empty"><h3>{query.q?'No exact matches yet':'The directory is being prepared'}</h3><p>{query.q?'Try a provider, product name, or simpler requirements. We only recommend products listed in our catalog.':'Published hosting products will appear here. There is no need to search first.'}</p>{data.suggestions.length>0&&<><p>Try a new search:</p><div className="sd-suggestions">{data.suggestions.map(s=><button key={s} onClick={()=>patch({q:s,page:1})}>{s} →</button>)}</div></>}</div>}
    {data.products.length<data.total&&<div className="sd-load-more"><button disabled={busy} onClick={loadMore}>{busy?'Loading…':'Load More Plans'}</button></div>}
    <p className="sd-disclosure">Our catalog covers listed partners. We may earn a commission through our links. Prices and requirements need checking before purchase. Some searches use AI to interpret your request using published catalog summaries; AI providers may process that request. </p></section><ServerExtras content={content}/></>;
}
