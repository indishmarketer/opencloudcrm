"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import SafeImage from "@/components/SafeImage";
import { StarRating } from "@/components/DirectoryToolCard";

type SameCategoryTool = {
  slug: string;
  name: string;
  logo_url: string | null;
  rating: number | null;
  pricing_type: string;
};

export default function ToolHeroCompareButton({
  currentTool,
  categorySlug,
  categoryName,
  sameCategoryTools,
}: {
  currentTool: { slug: string; name: string };
  categorySlug: string;
  categoryName: string;
  sameCategoryTools: SameCategoryTool[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sameCategoryTools.filter(
      (t) => t.slug !== currentTool.slug && (!q || t.name.toLowerCase().includes(q)),
    );
  }, [sameCategoryTools, currentTool.slug, query]);

  if (sameCategoryTools.length <= 1) return null;

  function toggle(slug: string) {
    setPicked((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 3) return prev;
      return [...prev, slug];
    });
  }

  function goCompare() {
    if (picked.length === 0) return;
    setOpen(false);
    const ordered = [currentTool.slug, ...picked].map((s) => encodeURIComponent(s)).sort();
    router.push(`/tools/${categorySlug}/compare?tools=${ordered.join(",")}`);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setPicked([]); setQuery(""); setOpen(true); }}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-paper/25 bg-transparent px-4 py-2 text-center text-sm font-medium text-paper transition-colors hover:bg-paper/10"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M12 3v18M3 7h18M6 7l-3 7h6l-3-7Zm12 0-3 7h6l-3-7Z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Compare
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-picker-title"
        >
          <div className="relative w-full max-w-md rounded-3xl border border-line bg-white p-6 text-ink shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close modal"
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-line text-sm text-ink-soft hover:border-ink hover:text-ink"
            >
              ×
            </button>

            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{categoryName}</p>
            <h3 id="compare-picker-title" className="mt-1 pr-8 font-display text-xl font-semibold">
              Compare {currentTool.name} with…
            </h3>
            <p className="mt-1 text-xs text-ink-soft">
              Select 1 to 3 other tools in {categoryName} for a side-by-side comparison.
            </p>

            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${categoryName} tools...`}
              className="mt-4 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm outline-none focus:border-accent"
            />

            <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {candidates.length === 0 ? (
                <p className="py-4 text-center text-xs text-ink-soft">No other tools match in this category.</p>
              ) : (
                candidates.map((t) => {
                  const active = picked.includes(t.slug);
                  return (
                    <button
                      key={t.slug}
                      type="button"
                      onClick={() => toggle(t.slug)}
                      aria-pressed={active}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active ? "border-accent bg-accent-soft/60" : "border-line bg-white hover:border-ink/30"
                      }`}
                    >
                      {t.logo_url ? (
                        <SafeImage src={t.logo_url} alt={`${t.name} logo`} width={28} height={28} className="h-7 w-7 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5" />
                      ) : (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-xs font-semibold text-accent">
                          {t.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{t.name}</span>
                      <StarRating rating={t.rating} />
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-xs ${
                          active ? "border-accent bg-accent text-accent-on" : "border-line text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={picked.length === 0}
                onClick={goCompare}
                className="flex-1 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                Compare ({picked.length + 1} tools) →
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-line px-4 py-2.5 text-sm font-medium text-ink-soft hover:border-ink hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
