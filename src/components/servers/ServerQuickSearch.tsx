"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, ChevronLeft, Home, X } from "lucide-react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";

type Hop = { path: string; label: string };
const POPULAR = ["cheapest VPS", "VPS with 8 GB RAM", "Hostinger KVM 2", "managed VPS", "GPU server for AI", "VPS under $10/month", "cloud hosting for n8n"];

/** The site-wide search (GlobalSearch.tsx) indexes static pages, not the DB-backed
 * catalog, so plan/provider/compare pages get their own trigger here -- same visual
 * language (a button that opens a centered overlay), scoped to products instead.
 * The provider page passes only showHome (home icon, left). The plan page passes
 * backTo (its provider's page, left) plus showHome with homeSide="right" -- back on
 * one side, home on the other, rather than cycling through sibling plans. */
export default function ServerQuickSearch({ backTo, showHome, homeSide = "left" }: { backTo?: Hop | null; showHome?: boolean; homeSide?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DirectoryProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) { setQuery(""); setResults([]); return; }
    inputRef.current?.focus();
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = "unset"; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (modalRef.current && !modalRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) { setResults([]); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    const id = setTimeout(() => {
      fetch(`/api/servers/directory?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((r) => r.json()).then((b) => { setResults(b.products ?? []); setLoading(false); })
        .catch(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(id); controller.abort(); };
  }, [query, open]);

  const lower = query.trim().toLowerCase();
  const hints = (lower ? POPULAR.filter((h) => h.toLowerCase().includes(lower) && h.toLowerCase() !== lower) : POPULAR).slice(0, lower ? 3 : 6);
  const home = <Link href="/servers" className="sq-arrow" aria-label="Server directory home"><Home size={18}/></Link>;
  const empty = <span className="sq-arrow sq-arrow-empty" aria-hidden/>;
  return <div className="sq-nav">
    {backTo ? <Link href={backTo.path} className="sq-arrow" aria-label={`Back to ${backTo.label}`}><ChevronLeft size={18}/></Link>
      : showHome && homeSide === "left" ? home : empty}
    <button type="button" className="sq-trigger" onClick={() => setOpen(true)}><Search size={16}/> Search servers...</button>
    {showHome && homeSide === "right" ? home : empty}
    {open && <div className="sq-overlay" role="dialog" aria-modal="true">
      <div className="sq-modal" ref={modalRef}>
        <div className="sq-modal-head">
          <Search size={18}/>
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by provider, plan, or what you want to run..."/>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close"><X size={16}/></button>
        </div>
        <div className="sq-modal-body">
          {loading ? <p className="sq-modal-note">Searching…</p>
            : results.length ? <ul className="sq-results">{results.slice(0, 8).map((p) => <li key={p.id}><Link href={p.path} onClick={() => setOpen(false)}><span className="sq-result-name">{p.provider_name} {p.name}</span><span className="sq-result-spec">{p.vcpu ?? "?"} vCPU · {p.ram_gb ?? "?"} GB RAM</span></Link></li>)}</ul>
            : query.trim() ? <p className="sq-modal-note">No products match &quot;{query}&quot;.</p>
            : null}
          {!loading && hints.length > 0 && <><p className="sq-hint-title">{query.trim() ? "Try searching" : "Popular searches"}</p><ul className="sq-results">{hints.map((h) => <li key={h}><button type="button" className="sq-hint" onClick={() => setQuery(h)}><Search size={14}/> {h}</button></li>)}</ul></>}
        </div>
      </div>
    </div>}
  </div>;
}
