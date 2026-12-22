"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, ChevronLeft, ChevronRight, Home, X } from "lucide-react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";

type Hop = { path: string; label: string };

/** The site-wide search (GlobalSearch.tsx) indexes static pages, not the DB-backed
 * catalog, so plan/provider/compare pages get their own trigger here -- same visual
 * language (a button that opens a centered overlay), scoped to products instead.
 * The plan page passes prev/next to cycle a provider's other plans; the provider page
 * passes backLink/showHome instead for a symmetrical "All Servers ... Home" row. */
export default function ServerQuickSearch({ prev, next, backLink, showHome }: { prev?: Hop | null; next?: Hop | null; backLink?: Hop; showHome?: boolean }) {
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

  return <div className="sq-nav">
    {backLink ? <Link href={backLink.path} className="sq-back"><ChevronLeft size={16}/> {backLink.label}</Link>
      : prev ? <Link href={prev.path} className="sq-arrow" aria-label={`Previous: ${prev.label}`}><ChevronLeft size={18}/></Link>
      : <span className="sq-arrow sq-arrow-empty" aria-hidden/>}
    <button type="button" className="sq-trigger" onClick={() => setOpen(true)}><Search size={16}/> Search servers...</button>
    {showHome ? <Link href="/servers" className="sq-arrow" aria-label="Server directory home"><Home size={18}/></Link>
      : next ? <Link href={next.path} className="sq-arrow" aria-label={`Next: ${next.label}`}><ChevronRight size={18}/></Link>
      : <span className="sq-arrow sq-arrow-empty" aria-hidden/>}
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
            : <p className="sq-modal-note">Search by provider, plan name, or requirement.</p>}
        </div>
      </div>
    </div>}
  </div>;
}
