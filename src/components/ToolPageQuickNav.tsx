"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SafeImage from "@/components/SafeImage";

type NavTool = {
  slug: string;
  name: string;
  category_slug: string;
  category_name?: string;
  logo_url?: string | null;
};

type NavCategory = {
  slug: string;
  name: string;
  tool_count: number;
};

export default function ToolPageQuickNav({
  prevTool,
  nextTool,
  tools,
  categories,
}: {
  prevTool: NavTool | null;
  nextTool: NavTool | null;
  tools: NavTool[];
  categories: NavCategory[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { cats: [] as NavCategory[], items: [] as NavTool[] };
    const cats = categories
      .filter((c) => c.tool_count > 0 && c.name.toLowerCase().includes(q))
      .slice(0, 3);
    const items = tools
      .filter((t) => t.name.toLowerCase().includes(q) || (t.category_name || "").toLowerCase().includes(q))
      .slice(0, 6);
    return { cats, items };
  }, [query, categories, tools]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (matches.items[0]) {
      setOpen(false);
      router.push(`/tools/${matches.items[0].category_slug}/${matches.items[0].slug}`);
    } else if (matches.cats[0]) {
      setOpen(false);
      router.push(`/tools/${matches.cats[0].slug}`);
    }
  }

  const arrowClass =
    "grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink-soft shadow-xs transition-colors hover:border-accent hover:text-ink";

  return (
    <div className="flex items-center justify-between gap-2.5 sm:gap-3">
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/tools"
          aria-label="Tools Directory Home"
          title="All Tools Directory"
          className={arrowClass}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        {prevTool ? (
          <Link
            href={`/tools/${prevTool.category_slug}/${prevTool.slug}`}
            aria-label={`Previous tool: ${prevTool.name}`}
            title={`Previous: ${prevTool.name}`}
            className={arrowClass}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        ) : (
          <span aria-hidden="true" className="h-10 w-10 shrink-0" />
        )}
      </div>

      <div ref={wrapRef} className="relative mx-auto w-full max-w-md">
        <form onSubmit={onSubmit} role="search">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2 shadow-xs focus-within:border-accent">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-soft" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
            </svg>
            <label htmlFor="tool-page-quick-search" className="sr-only">Search tools or categories</label>
            <input
              id="tool-page-quick-search"
              type="search"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
              placeholder="Search tools or categories..."
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/70"
            />
          </div>
        </form>

        {open && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-2xl border border-line bg-white p-2 shadow-xl">
            {matches.cats.length === 0 && matches.items.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-ink-soft">No matching tools or categories.</p>
            ) : (
              <div className="space-y-1">
                {matches.cats.map((c) => (
                  <Link
                    key={`cat-${c.slug}`}
                    href={`/tools/${c.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-ink transition-colors hover:bg-paper-soft"
                  >
                    <span className="font-medium">{c.name}</span>
                    <span className="text-xs text-ink-soft">Category · {c.tool_count}</span>
                  </Link>
                ))}
                {matches.items.map((t) => (
                  <Link
                    key={`tool-${t.slug}`}
                    href={`/tools/${t.category_slug}/${t.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink transition-colors hover:bg-paper-soft"
                  >
                    {t.logo_url ? (
                      <SafeImage src={t.logo_url} alt="" width={24} height={24} className="h-6 w-6 shrink-0 rounded-md border border-line object-contain p-0.5" />
                    ) : (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent-soft text-xs font-semibold text-accent">
                        {t.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                    {t.category_name && <span className="shrink-0 text-xs text-ink-soft">{t.category_name}</span>}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {nextTool ? (
        <Link
          href={`/tools/${nextTool.category_slug}/${nextTool.slug}`}
          aria-label={`Next tool: ${nextTool.name}`}
          title={`Next: ${nextTool.name}`}
          className={arrowClass}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      ) : (
        <span aria-hidden="true" className="h-10 w-10 shrink-0" />
      )}
    </div>
  );
}
