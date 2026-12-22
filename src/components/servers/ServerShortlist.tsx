"use client";
import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
const key='server-product-shortlist';
const event='server-shortlist-change';
const empty=()=> '[]';
function snapshot(){try{return sessionStorage.getItem(key)||'[]';}catch{return '[]';}}
function subscribe(callback:()=>void){window.addEventListener(event,callback);window.addEventListener('storage',callback);return()=>{window.removeEventListener(event,callback);window.removeEventListener('storage',callback);};}
export function useServerShortlist(){
  const raw=useSyncExternalStore(subscribe,snapshot,empty);
  const ids=useMemo<number[]>(()=>{try{const parsed:unknown=JSON.parse(raw);return Array.isArray(parsed)?[...new Set(parsed.filter((n):n is number=>Number.isInteger(n)&&n>0))].slice(0,4):[];}catch{return [];}},[raw]);
  function write(next:number[]){try{sessionStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new Event(event));}catch{/* Browsing remains available when storage is blocked. */}}
  return {ids,toggle:(id:number)=>write(ids.includes(id)?ids.filter(n=>n!==id):ids.length<4?[...ids,id]:ids),clear:()=>write([])};
}
export default function ServerShortlist(){const {ids,clear}=useServerShortlist();const path=usePathname();if(!ids.length||path.startsWith('/servers/compare'))return null;return <aside className="sd-compare-tray" aria-label="Product comparison shortlist"><div><strong>{ids.length} {ids.length===1?'plan':'plans'} selected</strong><span>Keep browsing providers to add more.</span></div><Link className="sf-button sf-button-primary" href={`/servers/compare?products=${ids.join(',')}`}>Compare Side-by-Side</Link><button className="sf-text-link" onClick={clear}>Clear</button></aside>;}
