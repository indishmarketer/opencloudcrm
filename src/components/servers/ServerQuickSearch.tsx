"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, ChevronLeft, ArrowRight, Home, X } from "lucide-react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { cpuCountLabel } from "@/lib/servers/format";

type Hop = { path: string; label: string };
const POPULAR = [
  "cheapest VPS",
  "VPS with 8 GB RAM",
  "Hostinger KVM 2",
  "managed VPS",
  "GPU server for AI",
  "VPS under $10/month",
  "cloud hosting for n8n",
];

export default function ServerQuickSearch({
  backTo,
  nextTo,
  showHome,
  homeSide = "left",
  placeholder = "Search servers...",
}: {
  backTo?: Hop | null;
  nextTo?: Hop | null;
  showHome?: boolean;
  homeSide?: "left" | "right";
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DirectoryProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const closeModal = useCallback(() => {
    setOpen(false);
    setQuery("");
    setResults([]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closeModal]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) closeModal();
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open, closeModal]);

  useEffect(() => {
    if (!open || !query.trim()) return;
    const controller = new AbortController();
    const id = setTimeout(() => {
      setLoading(true);
      fetch(`/api/servers/directory?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((b) => {
          setResults(b.products ?? []);
          setLoading(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [query, open]);

  const lower = query.trim().toLowerCase();
  const visibleResults = open && query.trim() ? results : [];
  const showLoading = open && Boolean(query.trim()) && loading;
  const hints = (
    lower ? POPULAR.filter((h) => h.toLowerCase().includes(lower) && h.toLowerCase() !== lower) : POPULAR
  ).slice(0, lower ? 3 : 6);
  const home = (
    <Link href="/servers" className="sq-arrow" aria-label="Server directory home">
      <Home size={18} />
    </Link>
  );
  const empty = <span className="sq-arrow sq-arrow-empty" aria-hidden />;

  return (
    <div className="sq-nav">
      {backTo ? (
        <Link href={backTo.path} className="sq-back" aria-label={`Back to ${backTo.label}`}>
          <ChevronLeft size={16} />
          <span>{backTo.label}</span>
        </Link>
      ) : showHome && homeSide === "left" ? (
        home
      ) : (
        empty
      )}

      <button type="button" className="sq-trigger" onClick={() => setOpen(true)}>
        <Search size={15} className="shrink-0" /> <span className="truncate">{placeholder}</span>
      </button>

      <div className="sq-right">
        {showHome && homeSide === "right" ? home : null}
        {nextTo ? (
          <Link href={nextTo.path} className="sq-arrow" aria-label={`Next: ${nextTo.label}`} title={nextTo.label}>
            <ArrowRight size={16} />
          </Link>
        ) : !showHome || homeSide !== "right" ? (
          empty
        ) : null}
      </div>

      {open && (
        <div className="sq-overlay" role="dialog" aria-modal="true">
          <div className="sq-modal" ref={modalRef}>
            <div className="sq-modal-head">
              <Search size={18} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by provider, plan, or what you want to run..."
              />
              <button type="button" onClick={closeModal} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="sq-modal-body">
              {showLoading ? (
                <p className="sq-modal-note">Searching…</p>
              ) : visibleResults.length ? (
                <ul className="sq-results">
                  {visibleResults.slice(0, 8).map((p) => (
                    <li key={p.id}>
                      <Link href={p.path} onClick={closeModal}>
                        <span className="sq-result-name">
                          {p.provider_name} {p.name}
                        </span>
                        <span className="sq-result-spec">
                          {cpuCountLabel(p.vcpu,p.facts)} · {p.ram_gb ?? "?"} GB RAM
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : query.trim() ? (
                <p className="sq-modal-note">No products match &quot;{query}&quot;.</p>
              ) : null}
              {!showLoading && hints.length > 0 && (
                <>
                  <p className="sq-hint-title">{query.trim() ? "Try searching" : "Popular searches"}</p>
                  <ul className="sq-results">
                    {hints.map((h) => (
                      <li key={h}>
                        <button type="button" className="sq-hint" onClick={() => setQuery(h)}>
                          <Search size={14} /> {h}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
