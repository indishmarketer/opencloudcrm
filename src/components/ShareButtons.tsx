"use client";

import { useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** The page URL tagged with where it was shared, so a visit from the shared
 * link is credited to that app instead of showing as "direct" (WhatsApp,
 * Telegram and the phone share sheet send no referrer). Canonical tags keep
 * the tagged URLs out of search results. */
function tagged(url: string, source: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", source);
    u.searchParams.set("utm_medium", "share");
    return u.toString();
  } catch {
    return url;
  }
}

export default function ShareButtons({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const encodedTitle = encodeURIComponent(title);
  const enc = (source: string) => encodeURIComponent(tagged(url, source));

  // The phone share sheet exists only in the browser, and not everywhere.
  const canShare = useSyncExternalStore(noopSubscribe, () => typeof navigator.share === "function", () => false);

  const links = [
    {
      label: "X",
      href: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${enc("x")}`,
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc("facebook")}`,
    },
    {
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc("linkedin")}`,
    },
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedTitle}%20${enc("whatsapp")}`,
    },
    {
      label: "Telegram",
      href: `https://t.me/share/url?url=${enc("telegram")}&text=${encodedTitle}`,
    },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(tagged(url, "copy-link"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url: tagged(url, "share-sheet") });
    } catch {
      // cancelled
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink-soft">Share:</span>
      {canShare && (
        <button
          onClick={nativeShare}
          className="rounded-full border border-line px-4 py-1.5 text-xs font-medium transition-colors hover:border-ink"
        >
          Share
        </button>
      )}
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-line px-4 py-1.5 text-xs font-medium transition-colors hover:border-ink"
        >
          {l.label}
        </a>
      ))}
      <button
        onClick={copyLink}
        className="rounded-full border border-line px-4 py-1.5 text-xs font-medium transition-colors hover:border-ink"
      >
        {copied ? "Copied!" : "Copy link"}
      </button>
    </div>
  );
}
