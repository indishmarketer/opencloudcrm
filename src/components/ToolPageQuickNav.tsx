"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DirectorySearchSuggest from "@/components/DirectorySearchSuggest";
import type { SearchCatalogCategory, SearchCatalogTool } from "@/lib/directorySearchSuggest";

type NavLinkTool = {
  slug: string;
  name: string;
  category_slug: string;
};

export default function ToolPageQuickNav({
  prevTool,
  nextTool,
  tools,
  categories,
}: {
  prevTool: NavLinkTool | null;
  nextTool: NavLinkTool | null;
  tools: SearchCatalogTool[];
  categories: SearchCatalogCategory[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submitQuery(raw: string) {
    const cleaned = raw.trim();
    if (!cleaned) return;
    router.push(`/tools?q=${encodeURIComponent(cleaned)}`);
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

      <DirectorySearchSuggest
        inputId="tool-page-quick-search"
        ariaLabel="Search tools or categories"
        placeholder="Search tools, categories, or use cases..."
        variant="compact"
        className="mx-auto w-full max-w-md"
        value={query}
        onChange={setQuery}
        onSearchSubmit={submitQuery}
        tools={tools}
        categories={categories}
        boxClassName="flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2 shadow-xs focus-within:border-accent"
        inputClassName="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/70"
      />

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
