"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import Turnstile from "@/components/Turnstile";
import DirectoryCards from "@/components/servers/DirectoryCards";
import ServerExtras from "@/components/servers/ServerExtras";
import ProviderCards from "@/components/servers/ProviderCards";
import type { DirectoryProvider } from "@/lib/servers/directory";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import type { DirectoryQuery, DirectoryResult } from "@/lib/servers/directorySearch";
import type { ServerFinderContent } from "@/lib/servers/contentSchema";
const SEARCH_EXAMPLES=["cheapest VPS server","I need a GPU server for AI image generation","VPS to host my application","Hostinger KVM 1","managed VPS with 8 GB RAM","server under ₹1500/month","VPS under $20/month","cloud hosting for n8n automations"];
export default function ServerDirectory({initial,initialQuery,content,providers}:{initial:DirectoryResult;initialQuery:DirectoryQuery;content:ServerFinderContent;providers:DirectoryProvider[]}) {
  const [data,setData]=useState(initial),[query,setQuery]=useState(initialQuery),[text,setText]=useState(initialQuery.q),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [challenge,setChallenge]=useState<DirectoryQuery|null>(null),[challengeKey,setChallengeKey]=useState(0);
  const [exampleIndex,setExampleIndex]=useState(0);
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
  const visibleProviders=providers.filter(p=>query.category==='all'||p.categories.includes(query.category));
  const verified=useCallback((token:string)=>{if(challenge&&token&&token!=='turnstile-not-configured')void run(challenge,token);},[challenge,run]);
  return <><section className="sf-hero sd-hero"><h1>{content.hero_title}</h1><p className="sf-intro">{content.hero_description}</p><form className="sf-search" role="search" action="/servers" onSubmit={e=>{e.preventDefault();void run({...query,q:text,page:1});}}><label className="sr-only" htmlFor="directory-search">Find a hosting product</label><Search size={22} aria-hidden/><input id="directory-search" name="q" maxLength={200} value={text} onChange={e=>setText(e.target.value)} placeholder={SEARCH_EXAMPLES[exampleIndex]}/><button type="submit">Search →</button></form>
    <nav className="sd-categories" aria-label="Hosting categories"><button className={query.category==='all'?'active':''} onClick={()=>void run({q:'',category:'all',page:1,sort:query.sort})}>All servers</button>{Object.entries(CATEGORY_LABELS).map(([key,label])=><Link key={key} className={query.category===key?'active':''} href={`/servers/${key}`}>{label}</Link>)}</nav></section>
    {!query.q&&<section className="sd-results" aria-label="Hosting providers"><div className="sd-results-heading"><h2>Explore providers</h2><p>Find a provider, then explore its products</p></div><ProviderCards providers={visibleProviders}/>{!visibleProviders.length&&<p className="sf-notice">Providers will appear here when they are published.</p>}</section>}
    <section className="sd-results" aria-label="Server products" aria-busy={busy}><div className="sd-results-heading"><h2>{query.q?'Matching products':'Explore all products'}</h2><p role="status">{busy?'Searching…':`${data.total} ${data.total===1?'product':'products'}`}</p><label className="sd-sort"><span className="sr-only">Sort</span><select value={query.sort} onChange={e=>void run({...query,sort:e.target.value as DirectoryQuery['sort'],page:1})}><option value="match">Best match</option><option value="cost">Price: low to high</option></select></label>{query.q&&<button className="sf-text-link" onClick={()=>void run({q:'',category:'all',page:1,sort:query.sort})}>Clear search</button>}</div>{error&&<p role="alert" className="sf-notice">{error}</p>}{data.notice&&<p className="sf-notice">{data.notice}</p>}{challenge&&<div className="sd-verification"><p>Complete verification to continue this search.</p><Turnstile key={challengeKey} action="server-search" onToken={verified}/></div>}
    {data.products.length?<DirectoryCards products={data.products}/>:<div className="sd-empty"><h3>{query.q?'No exact matches yet':'The directory is being prepared'}</h3><p>{query.q?'Try a provider, product name, or simpler requirements. We only recommend products listed in our catalog.':'Published hosting products will appear here. There is no need to search first.'}</p>{data.suggestions.length>0&&<><p>Try a new search:</p><div className="sd-suggestions">{data.suggestions.map(s=><button key={s} onClick={()=>void run({q:s,category:'all',page:1,sort:query.sort})}>{s} →</button>)}</div></>}</div>}
    {data.total>24&&<div className="sf-pagination"><button disabled={busy||query.page<=1} onClick={()=>void run({...query,page:query.page-1})}>Previous</button><span>Page {query.page} of {Math.ceil(data.total/24)}</span><button disabled={busy||query.page*24>=data.total} onClick={()=>void run({...query,page:query.page+1})}>Next</button></div>}
    <p className="sd-disclosure">Our catalog covers listed partners. We may earn a commission through our links. Prices and requirements need checking before purchase. Some searches use AI to interpret your request using published catalog summaries; AI providers may process that request. </p></section><ServerExtras content={content}/></>;
}
