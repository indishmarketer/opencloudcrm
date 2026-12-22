"use client";
import { useEffect, useRef, useState } from "react";
import { Share2, Link2, Check } from "lucide-react";
import { SOCIAL_ICON_PATHS } from "@/components/SocialIcon";

const WHATSAPP = "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z";
const Brand = ({ d }: { d: string }) => <svg aria-hidden viewBox="0 0 24 24" width={16} height={16} fill="currentColor"><path d={d}/></svg>;

/** Share menu for provider, plan and comparison pages: LinkedIn, Facebook, X, WhatsApp
 * and copy link. Uses the page's canonical address so previews pick up its OG image. */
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
    { label: "LinkedIn", icon: SOCIAL_ICON_PATHS.linkedin, color: "#0a66c2", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: "Facebook", icon: SOCIAL_ICON_PATHS.facebook, color: "#1877f2", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "X (Twitter)", icon: SOCIAL_ICON_PATHS.x, color: "#000", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { label: "WhatsApp", icon: WHATSAPP, color: "#25d366", href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  return <div className="sd-share" ref={ref}>
    <button type="button" className="sd-share-btn" aria-label="Share this page" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}><Share2 size={14}/> <span>Share</span></button>
    {open && <div className="sd-share-menu" role="menu">
      {targets.map((s) => <a key={s.label} role="menuitem" href={s.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}><span style={{ color: s.color, display: "flex" }}><Brand d={s.icon}/></span>{s.label}</a>)}
      <button type="button" role="menuitem" onClick={copy}>{copied ? <><Check size={16} color="#1c7a34"/> Link copied</> : <><Link2 size={16}/> Copy link</>}</button>
    </div>}
  </div>;
}
