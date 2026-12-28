"use client";

import { useState } from "react";
import { Check, Copy, Moon, Sun } from "lucide-react";

/**
 * Shown on Screen 4 (Confirmation) and /tools/submission/[token] when a listing
 * is on the Free with Badge ($0) option. Supports both Light and Dark badge
 * modes so founders can match their own site footer theme cleanly.
 */
export default function DirectorySubmitBadgeCard({
  siteOrigin,
  siteName,
  categorySlug,
  slug,
  toolName,
  priceLabel,
  submissionToken,
  initialBadgePageUrl,
  backlinkVerifiedAt,
  onBadgeUrlSaved,
  onSwitchedToPaid,
}: {
  siteOrigin: string;
  siteName: string;
  categorySlug: string;
  slug: string;
  toolName: string;
  priceLabel: string;
  submissionToken: string;
  initialBadgePageUrl?: string | null;
  backlinkVerifiedAt?: string | null;
  onBadgeUrlSaved?: (url: string) => void;
  onSwitchedToPaid?: () => void;
}) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [copied, setCopied] = useState(false);
  const [badgePageUrl, setBadgePageUrl] = useState(initialBadgePageUrl || "");
  const [savingUrl, setSavingUrl] = useState(false);
  const [switchingTier, setSwitchingTier] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const liveUrl = `${siteOrigin}/tools/${categorySlug}/${slug}`;
  const badgeImgUrl = `${siteOrigin}/api/directory/badge?theme=${theme}`;
  const escAttr = (val: string) =>
    val.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const snippet = `<a href="${escAttr(liveUrl)}" target="_blank" rel="noopener"><img src="${escAttr(badgeImgUrl)}" alt="${escAttr(`${toolName} is listed on ${siteName}`)}" width="212" height="56" /></a>`;

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: user can copy directly from code block
    }
  }

  async function saveBadgeUrl(event: React.FormEvent) {
    event.preventDefault();
    if (!badgePageUrl.trim()) return;
    setSavingUrl(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/directory/submission/${encodeURIComponent(submissionToken)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_badge_url", badge_page_url: badgePageUrl.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not save badge URL.");
      setBadgePageUrl(body.badge_page_url || badgePageUrl.trim());
      setFeedback("Saved! Our reviewer will check this page during review.");
      onBadgeUrlSaved?.(body.badge_page_url || badgePageUrl.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save badge URL.");
    } finally {
      setSavingUrl(false);
    }
  }

  async function switchToPaid() {
    setSwitchingTier(true);
    setError("");
    try {
      const res = await fetch(`/api/directory/submission/${encodeURIComponent(submissionToken)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "switch_to_paid" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not switch tier right now.");
      onSwitchedToPaid?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch tier right now.");
    } finally {
      setSwitchingTier(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">
            Next Step: Add Your Directory Badge
          </h3>
          <p className="mt-1 text-sm text-ink-soft">
            Place this small badge on your website footer (light or dark mode) to verify your free listing.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full border border-line bg-paper-soft/60 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors ${
              theme === "light" ? "bg-white text-ink shadow-xs" : "text-ink-soft hover:text-ink"
            }`}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            Light
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors ${
              theme === "dark" ? "bg-[#161616] text-white shadow-xs" : "text-ink-soft hover:text-ink"
            }`}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            Dark
          </button>
        </div>
      </div>

      <div
        className={`mt-4 rounded-2xl border px-4 py-6 text-center transition-colors ${
          theme === "dark"
            ? "border-[#2a2a28] bg-[#1e1e1c]"
            : "border-line bg-paper-soft"
        }`}
      >
        <p
          className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
            theme === "dark" ? "text-white/60" : "text-ink-soft"
          }`}
        >
          {theme === "dark" ? "Dark Mode Badge Preview" : "Light Mode Badge Preview"}
        </p>
        <div className="mt-3 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/directory/badge?theme=${theme}`}
            alt={`${toolName} is listed on ${siteName}`}
            width={212}
            height={56}
            className="h-14 w-auto"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-[#181818] p-3.5 text-white sm:flex-row sm:items-center sm:justify-between">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs text-white/90">
          {snippet}
        </code>
        <button
          type="button"
          onClick={copySnippet}
          aria-label={`Copy ${theme} badge HTML for ${toolName}`}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-on transition-opacity hover:opacity-90"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy HTML
            </>
          )}
        </button>
      </div>

      <form onSubmit={saveBadgeUrl} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="badge-page-url" className="sr-only">
          URL where you placed the badge
        </label>
        <input
          id="badge-page-url"
          type="text"
          inputMode="url"
          value={badgePageUrl}
          onChange={(e) => setBadgePageUrl(e.target.value)}
          placeholder="Optional: paste URL where you added the badge (e.g. yourtool.com)"
          className="min-w-0 flex-1 rounded-xl border border-line bg-paper-soft/40 px-3.5 py-2 text-xs text-ink outline-none transition-colors focus:border-ink focus:bg-white"
        />
        <button
          type="submit"
          disabled={savingUrl || !badgePageUrl.trim()}
          className="shrink-0 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-45"
        >
          {savingUrl ? "Saving..." : "Save Badge URL"}
        </button>
      </form>

      {backlinkVerifiedAt && (
        <p className="mt-2 text-xs font-medium text-emerald-700">
          ✓ Badge link verified on your site.
        </p>
      )}
      {feedback && <p className="mt-2 text-xs font-medium text-emerald-700">{feedback}</p>}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      <div className="mt-4 border-t border-line pt-3.5 text-xs text-ink-soft">
        Prefer no badge?{" "}
        <button
          type="button"
          onClick={switchToPaid}
          disabled={switchingTier}
          className="font-medium text-accent underline-offset-2 hover:underline disabled:opacity-50"
        >
          {switchingTier ? "Switching..." : `Switch to the ${priceLabel} one-time express option →`}
        </button>
      </div>
    </div>
  );
}
