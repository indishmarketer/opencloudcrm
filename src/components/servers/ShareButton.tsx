"use client";
import { useEffect, useRef, useState } from "react";
import { Share2, Link2, Check } from "lucide-react";

/** Share menu for provider and plan pages: LinkedIn, Facebook, X, WhatsApp and copy link.
 * The URL is the page's canonical address, so shared previews pick up its Open Graph image. */
export default function ShareButton({ path, title }: { path: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const url = typeof window === "undefined" ? path : new URL(path, window.location.origin).toString();
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const targets = [
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "X (Twitter)", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  return <div className="sd-share" ref={ref}>
    <button type="button" className="sd-share-btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}><Share2 size={14}/> Share</button>
    {open && <div className="sd-share-menu" role="menu">
      {targets.map((s) => <a key={s.label} role="menuitem" href={s.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>{s.label}</a>)}
      <button type="button" role="menuitem" onClick={copy}>{copied ? <><Check size={14}/> Link copied</> : <><Link2 size={14}/> Copy link</>}</button>
    </div>}
  </div>;
}
