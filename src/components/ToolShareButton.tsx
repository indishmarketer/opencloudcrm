"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Share2, X } from "lucide-react";
import { SOCIAL_ICON_PATHS } from "@/components/SocialIcon";
import { SITE_URL } from "@/config/brand";

const WHATSAPP_PATH =
  "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z";

function resolveShareUrl(path?: string): string {
  if (typeof window !== "undefined") {
    if (!path) return window.location.href;
    try {
      return new URL(path, window.location.origin).toString();
    } catch {
      return window.location.href;
    }
  }
  if (!path) return SITE_URL;
  try {
    return new URL(path, SITE_URL).toString();
  } catch {
    return SITE_URL;
  }
}

export default function ToolShareButton({
  title,
  subtitle,
  path,
  variant = "light",
  label = "Share",
  className = "",
}: {
  title: string;
  subtitle?: string;
  path?: string;
  variant?: "dark" | "light";
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [instagramHint, setInstagramHint] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const shareUrl = resolveShareUrl(path);
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(title);

  async function copyUrl(fromInstagram = false) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      if (fromInstagram) {
        setInstagramHint(true);
        window.setTimeout(() => setInstagramHint(false), 3500);
      } else {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Clipboard blocked in restricted context; user can still copy from input.
    }
  }

  const triggerClass =
    variant === "dark"
      ? "inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-paper/25 bg-transparent px-4 py-2 text-center text-sm font-medium text-paper transition-colors hover:bg-paper/10"
      : "inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-xs transition-colors hover:border-accent hover:text-accent";

  const platforms = [
    {
      name: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      colorClass: "text-[#0A66C2] bg-[#0A66C2]/10 border-[#0A66C2]/20",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
          <path d={SOCIAL_ICON_PATHS.linkedin} />
        </svg>
      ),
    },
    {
      name: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      colorClass: "text-[#1877F2] bg-[#1877F2]/10 border-[#1877F2]/20",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
          <path d={SOCIAL_ICON_PATHS.facebook} />
        </svg>
      ),
    },
    {
      name: "WhatsApp",
      href: `https://wa.me/?text=${encodeURIComponent(`${title} — ${shareUrl}`)}`,
      colorClass: "text-[#169C46] bg-[#25D366]/12 border-[#25D366]/25",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
          <path d={WHATSAPP_PATH} />
        </svg>
      ),
    },
    {
      name: "X",
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      colorClass: "text-ink bg-paper-soft border-line",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
          <path d={SOCIAL_ICON_PATHS.x} />
        </svg>
      ),
    },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCopied(false);
          setInstagramHint(false);
          setOpen(true);
        }}
        className={`${triggerClass} ${className}`.trim()}
      >
        <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tool-share-modal-title"
          >
            <div className="relative w-full max-w-md rounded-3xl border border-line bg-white p-6 text-ink shadow-2xl">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close share dialog"
                className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <p className="text-xs font-semibold uppercase tracking-wide text-accent">Share</p>
              <h3 id="tool-share-modal-title" className="mt-1 pr-8 font-display text-xl font-semibold text-ink">
                {title}
              </h3>
              {subtitle && <p className="mt-1 text-xs text-ink-soft">{subtitle}</p>}

              <div className="mt-5 grid grid-cols-5 gap-2.5">
                {platforms.map((item) => (
                  <a
                    key={item.name}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-paper-soft/50 px-2 py-3 text-center transition-all hover:border-accent hover:bg-white hover:shadow-xs"
                  >
                    <span className={`grid h-10 w-10 place-items-center rounded-xl border ${item.colorClass}`}>
                      {item.icon}
                    </span>
                    <span className="text-[11px] font-medium text-ink">{item.name}</span>
                  </a>
                ))}

                <a
                  href="https://www.instagram.com/direct/inbox/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void copyUrl(true);
                  }}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-paper-soft/50 px-2 py-3 text-center transition-all hover:border-accent hover:bg-white hover:shadow-xs"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#E4405F]/25 bg-[#E4405F]/10 text-[#E4405F]">
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                    >
                      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
                    </svg>
                  </span>
                  <span className="text-[11px] font-medium text-ink">Instagram</span>
                </a>
              </div>

              {instagramHint && (
                <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  Link copied! Paste it directly in your Instagram chat.
                </p>
              )}

              <div className="mt-5">
                <label htmlFor="tool-share-url-input" className="block text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                  Shareable link
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-paper-soft p-1.5">
                  <input
                    id="tool-share-url-input"
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="min-w-0 flex-1 bg-transparent px-2.5 text-xs text-ink outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void copyUrl(false)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-on transition-opacity hover:opacity-90"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
