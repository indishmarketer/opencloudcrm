"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import BrandSelect from "@/components/BrandSelect";
import DirectoryToolCard, { type DirectoryToolCardData } from "@/components/DirectoryToolCard";
import ToolCompareTray from "@/components/ToolCompareTray";
import { surfaceStyle } from "@/lib/colorValue";

export type DirectoryData = {
  tools: DirectoryToolCardData[];
  categories: { slug: string; name: string; tool_count: number }[];
  heroLogos: { slug: string; name: string; logo_url: string }[];
  priceLabel: string;
};

type DirectoryState = DirectoryData & {
  query: string;
  setQuery: (value: string) => void;
  pricing: string;
  setPricing: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  sort: string;
  setSort: (value: string) => void;
  page: number;
  setPage: (value: number) => void;
};

const DirectoryContext = createContext<DirectoryState | null>(null);
const PER_PAGE = 24;
const POPUP_DISMISS_KEY = "directory_submit_popup_dismissed";
const PRICING_OPTIONS = [
  { value: "", label: "All pricing" }, { value: "free", label: "Free" },
  { value: "freemium", label: "Freemium" }, { value: "paid", label: "Paid" },
  { value: "free_api", label: "Free API" }, { value: "paid_api", label: "Paid API" },
];
const SORT_OPTIONS = [
  { value: "featured", label: "Sort: Featured" },
  { value: "rating", label: "Sort: Highest rated" },
  { value: "newest", label: "Sort: Newest" },
  { value: "az", label: "Sort: A-Z" },
  { value: "za", label: "Sort: Z-A" },
];

export function DirectoryProvider({ data, initialPricing, initialCategory, children }: {
  data: DirectoryData;
  initialPricing?: string;
  initialCategory?: string;
  children: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [pricing, setPricing] = useState(initialPricing || "");
  const [category, setCategory] = useState(initialCategory || "");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);
  return <DirectoryContext.Provider value={{ ...data, query, setQuery, pricing, setPricing, category, setCategory, sort, setSort, page, setPage }}>{children}</DirectoryContext.Provider>;
}

function useDirectory() { return useContext(DirectoryContext); }
function str(props: Record<string, unknown>, key: string, fallback = "") {
  const value = props[key];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}
function number(props: Record<string, unknown>, key: string, fallback: number) {
  const value = Number(props[key]);
  return Number.isFinite(value) ? value : fallback;
}
function sectionStyle(props: Record<string, unknown>): React.CSSProperties {
  const sideGap = number(props, "sideGap", 0);
  return {
    paddingTop: number(props, "paddingY", 48), paddingBottom: number(props, "paddingY", 48),
    paddingLeft: number(props, "paddingX", 24), paddingRight: number(props, "paddingX", 24),
    marginTop: number(props, "marginTop", 0), marginBottom: number(props, "marginBottom", 0),
    borderRadius: number(props, "borderRadius", 0),
    ...(sideGap > 0 ? { width: `calc(100% - ${sideGap * 2}px)`, marginLeft: "auto", marginRight: "auto" } : {}),
    ...surfaceStyle(str(props, "backgroundColor")),
  };
}
function elementStyle(props: Record<string, unknown>): React.CSSProperties {
  return { ...sectionStyle({ paddingY: 0, paddingX: 0, ...props }), color: str(props, "textColor") || undefined };
}

export function DirectorySearchBlock({ props }: { props: Record<string, unknown> }) {
  const directory = useDirectory();
  if (!directory) return null;
  const placeholder = str(props, "placeholder", "Search tools, categories, or use cases...");
  const searchLabel = str(props, "searchLabel", "Search");
  const rawSearchBg = str(props, "searchBackgroundColor", "#ffffff");
  const searchBg = rawSearchBg === "#262626" || rawSearchBg === "#211f1a" ? "#ffffff" : rawSearchBg;
  const rawBorder = str(props, "searchBorderColor", "#e2e2e0");
  const searchBorder = rawBorder === "#565656" || rawBorder === "#5a4a30" ? "#e2e2e0" : rawBorder;
  const rawBtnBg = str(props, "searchButtonColor");
  const btnBg = !rawBtnBg || rawBtnBg === "#ffffff" ? "var(--accent)" : rawBtnBg;
  const rawBtnText = str(props, "searchButtonTextColor");
  const btnText = !rawBtnText || rawBtnText === "#000000" ? "var(--accent-on)" : rawBtnText;
  const isLightField = /^#(fff|ffffff|f[0-9a-f]{5}|e[0-9a-f]{5})$/i.test(searchBg);

  const variables = {
    "--directory-input-height": `${number(props, "inputHeight", 62)}px`,
    "--directory-input-padding-x": `${number(props, "inputPaddingX", 20)}px`,
    "--directory-button-radius": `${number(props, "buttonRadius", 12)}px`,
    "--directory-search-bg": searchBg,
    "--directory-search-border": searchBorder,
    "--directory-search-button-bg": btnBg,
    "--directory-search-button-text": btnText,
  } as React.CSSProperties;
  const searchButtonStyle: React.CSSProperties = {
    background: "var(--directory-search-button-bg)",
    color: "var(--directory-search-button-text)",
    borderRadius: "var(--directory-button-radius)",
  };
  const showResults = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    document.getElementById("directory-results-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const maxWidth = Math.max(1040, number(props, "searchWidth", 1040));
  return (
    <div style={{ ...elementStyle(props), ...variables, maxWidth, marginInline: "auto" }} className={`w-full ${str(props, "mobileClass")}`}>
      <form onSubmit={showResults} role="search" className="min-w-0">
        <div
          className="flex min-w-0 items-center gap-2.5 border shadow-lg"
          style={{
            background: "var(--directory-search-bg)",
            borderColor: "var(--directory-search-border)",
            borderRadius: "calc(var(--directory-button-radius) + 4px)",
            paddingLeft: "var(--directory-input-padding-x)",
            paddingRight: "8px",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`h-5 w-5 shrink-0 ${isLightField ? "text-neutral-400" : "text-white/60"}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
          </svg>
          <label className="sr-only" htmlFor="directory-search">Search the tools directory</label>
          <input
            id="directory-search"
            type="search"
            value={directory.query}
            onChange={(event) => directory.setQuery(event.target.value)}
            placeholder={placeholder}
            style={{
              minHeight: "var(--directory-input-height)",
              color: isLightField ? "#0a0a0a" : str(props, "textColor", "#ffffff"),
            }}
            className={`min-w-0 flex-1 bg-transparent text-base outline-none ${isLightField ? "placeholder:text-neutral-400" : "placeholder:text-white/50"}`}
          />
          {directory.query && (
            <button
              type="button"
              onClick={() => directory.setQuery("")}
              className={`shrink-0 px-2 text-sm ${isLightField ? "text-neutral-500 hover:text-neutral-900" : "text-white/70 hover:text-white"}`}
            >
              Clear
            </button>
          )}
          <button
            type="submit"
            style={searchButtonStyle}
            className="inline-flex shrink-0 items-center justify-center px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
          >
            {searchLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

export function DirectoryLogosBlock({ props }: { props: Record<string, unknown> }) {
  const directory = useDirectory();
  if (!directory?.heroLogos.length) return null;
  return (
    <div aria-hidden="true" className={`tool-logo-marquee-viewport relative mt-4 ${str(props, "mobileClass")}`} style={{ ...elementStyle(props), overflow: "hidden" }}>
      <div className="tool-logo-marquee gap-4">
        {[...directory.heroLogos, ...directory.heroLogos].map((tool, index) => (
          <span key={`${tool.slug}-${index}`} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 p-2">
            <SafeImage src={tool.logo_url} alt="" width={40} height={40} className="h-9 w-9 object-contain opacity-80" />
          </span>
        ))}
      </div>
    </div>
  );
}

function pageRange(current: number, total: number): (number | null)[] {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  const sorted = [...new Set([1, current, total])].sort((a, b) => a - b);
  const output: (number | null)[] = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) output.push(null);
    output.push(value);
  });
  return output;
}

function DirectorySubmitPopup({ priceLabel }: { priceLabel: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(POPUP_DISMISS_KEY) === "1") return;
    } catch { /* storage disabled */ }

    const timer = window.setTimeout(() => setOpen(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  function dismiss() {
    setOpen(false);
    try {
      sessionStorage.setItem(POPUP_DISMISS_KEY, "1");
    } catch { /* storage disabled */ }
  }

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) dismiss(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="directory-submit-popup-title"
    >
      <div className="relative w-full max-w-md rounded-3xl border border-line bg-paper p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close popup"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-line text-sm text-ink-soft transition-colors hover:border-ink hover:text-ink"
        >
          ×
        </button>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
          List your product
        </span>
        <h3 id="directory-submit-popup-title" className="mt-3 font-display text-2xl font-semibold leading-snug text-ink">
          Built a tool marketers should know about?
        </h3>
        <p className="mt-2.5 text-sm leading-6 text-ink-soft">
          Get your product in front of creators, marketers, and founders. Submit free with our badge on your site, or {priceLabel} for a reviewed listing with no badge.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Link
            href="/tools/submit"
            onClick={dismiss}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-accent-on shadow-sm transition-opacity hover:opacity-90"
          >
            + Submit a Tool <span aria-hidden="true">→</span>
          </Link>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-full border border-line px-5 py-3 text-sm font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function DirectoryResultsBlock({ props }: { props: Record<string, unknown> }) {
  const directory = useDirectory();
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const results = useMemo(() => {
    if (!directory) return [];
    const query = directory.query.trim().toLowerCase();
    const filtered = directory.tools.filter((tool) => {
      if (directory.pricing && tool.pricing_type !== directory.pricing) return false;
      if (directory.category && tool.category_slug !== directory.category) return false;
      return !query || [tool.name, tool.tagline, tool.category_name, tool.subcategory].some((part) => part?.toLowerCase().includes(query));
    });
    if (directory.sort === "az") filtered.sort((a, b) => a.name.localeCompare(b.name));
    else if (directory.sort === "za") filtered.sort((a, b) => b.name.localeCompare(a.name));
    else if (directory.sort === "newest") filtered.sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
    else if (directory.sort === "rating") {
      filtered.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.name.localeCompare(b.name));
    } else {
      filtered.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (b.rating ?? -1) - (a.rating ?? -1) || a.name.localeCompare(b.name));
    }
    return filtered;
  }, [directory]);

  const query = directory?.query;
  const pricing = directory?.pricing;
  const category = directory?.category;
  const sort = directory?.sort;
  const setPage = directory?.setPage;
  useEffect(() => { setPage?.(1); }, [query, pricing, category, sort, setPage]);
  if (!directory) return null;

  // Compare is strictly category-scoped: enabled only when a specific category
  // is selected (never in "All categories"). Keep selections belonging only to
  // the currently active category so switching categories starts fresh.
  const canCompare = Boolean(directory.category);
  const activeCompareSlugs = canCompare
    ? compareSlugs.filter((slug) => results.some((t) => t.slug === slug))
    : [];

  function toggleCompare(slug: string) {
    if (!canCompare) return;
    setCompareSlugs((prev) => {
      const validPrev = prev.filter((s) => results.some((t) => t.slug === s));
      if (validPrev.includes(slug)) return validPrev.filter((s) => s !== slug);
      if (validPrev.length >= 4) return validPrev;
      return [...validPrev, slug];
    });
  }

  const compareSelectedTools = activeCompareSlugs
    .map((slug) => directory.tools.find((t) => t.slug === slug))
    .filter((t): t is DirectoryToolCardData => Boolean(t));

  const featuredTools = results.filter((tool) => tool.featured);
  const pageCount = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const currentPage = Math.min(directory.page, pageCount);
  const visible = results.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);
  const categoryOptions = [
    { value: "", label: `All categories (${directory.tools.length})` },
    ...directory.categories.filter((item) => item.tool_count > 0).map((item) => ({ value: item.slug, label: `${item.name} (${item.tool_count})` })),
  ];
  const activeCategoryName = directory.categories.find((item) => item.slug === directory.category)?.name;
  const movePage = (value: number) => { directory.setPage(value); document.getElementById("directory-results-top")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const { paddingLeft, paddingRight, ...outerStyle } = sectionStyle(props);
  return (
    <section style={outerStyle} id={str(props, "anchor") || undefined} className={str(props, "mobileClass") || undefined}>
      <DirectorySubmitPopup priceLabel={directory.priceLabel} />
      {canCompare && (
        <ToolCompareTray
          categorySlug={directory.category}
          categoryName={activeCategoryName}
          selected={compareSelectedTools}
          onRemove={(slug) => setCompareSlugs((prev) => prev.filter((s) => s !== slug))}
          onClear={() => setCompareSlugs([])}
        />
      )}
      <div className="mx-auto" style={{ maxWidth: number(props, "maxWidth", 1152) || 1152, paddingLeft, paddingRight }}>
        <div id="directory-results-top" className="scroll-mt-24" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <BrandSelect value={directory.category} onChange={directory.setCategory} options={categoryOptions} searchable searchPlaceholder="Search categories…" className="sm:w-60" />
            <BrandSelect value={directory.pricing} onChange={directory.setPricing} options={PRICING_OPTIONS} className="sm:w-40" />
            <BrandSelect value={directory.sort} onChange={directory.setSort} options={SORT_OPTIONS} className="sm:w-44" />
          </div>
          <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
            <Link
              href="/tools/submit"
              className="submit-tool-attention inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90"
            >
              <span aria-hidden="true">+</span> Submit a Tool
            </Link>
            <p className="text-sm font-medium text-ink-soft">
              {results.length} {results.length === 1 ? "tool" : "tools"}
              {activeCategoryName ? ` in ${activeCategoryName}` : ""}
            </p>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-line bg-white p-10 text-center">
            <p className="font-display text-lg font-semibold">{directory.tools.length === 0 ? "The directory is being built right now" : "Nothing matches that yet"}</p>
            <p className="mt-2 text-sm text-ink-soft">{directory.tools.length === 0 ? "Check back soon." : "Try a shorter search, or clear the filters."}</p>
          </div>
        ) : (
          <>
            {currentPage === 1 && featuredTools.length > 0 && (
              <div className="mt-8">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 fill-amber-500 text-amber-500">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.16 3.57a1 1 0 0 0 .95.69h3.753c.969 0 1.371 1.24.588 1.81l-3.037 2.206a1 1 0 0 0-.363 1.118l1.16 3.57c.3.921-.755 1.688-1.54 1.118l-3.037-2.206a1 1 0 0 0-1.175 0l-3.037 2.206c-.784.57-1.838-.197-1.539-1.118l1.16-3.57a1 1 0 0 0-.363-1.118L2.598 8.997c-.783-.57-.38-1.81.588-1.81h3.753a1 1 0 0 0 .95-.69l1.16-3.57Z" />
                  </svg>
                  Featured Picks
                </h2>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {featuredTools.map((tool) => (
                    <DirectoryToolCard
                      key={`featured-${tool.slug}`}
                      tool={tool}
                      variant="featured"
                      compareSelected={canCompare ? activeCompareSlugs.includes(tool.slug) : undefined}
                      onToggleCompare={canCompare ? () => toggleCompare(tool.slug) : undefined}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8">
              <h2 className="font-display text-lg font-semibold text-ink">
                All Tools{" "}
                <span className="text-sm font-normal text-ink-soft">
                  ({results.length} {results.length === 1 ? "tool" : "tools"})
                </span>
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((tool) => (
                  <DirectoryToolCard
                    key={tool.slug}
                    tool={tool}
                    compareSelected={canCompare ? activeCompareSlugs.includes(tool.slug) : undefined}
                    onToggleCompare={canCompare ? () => toggleCompare(tool.slug) : undefined}
                  />
                ))}
              </div>
            </div>

            {pageCount > 1 && (
              <nav aria-label="Directory pages" className="mt-10 flex flex-nowrap items-center justify-center gap-1.5 sm:gap-2">
                <button type="button" onClick={() => movePage(currentPage - 1)} disabled={currentPage === 1} aria-label="Previous page" className="shrink-0 rounded-full border border-line px-3 py-2 text-sm disabled:opacity-40">←</button>
                {pageRange(currentPage, pageCount).map((entry, index) => entry === null ? <span key={`gap-${index}`} aria-hidden="true">…</span> : <button key={entry} type="button" onClick={() => movePage(entry)} aria-label={`Page ${entry}`} aria-current={entry === currentPage ? "page" : undefined} className={`min-w-9 rounded-full border px-3 py-2 text-sm font-medium transition-all ${entry === currentPage ? "border-accent bg-accent text-accent-on shadow-[0_4px_12px_-4px_var(--accent)]" : "border-line hover:border-accent hover:text-accent"}`}>{entry}</button>)}
                <button type="button" onClick={() => movePage(currentPage + 1)} disabled={currentPage === pageCount} aria-label="Next page" className="shrink-0 rounded-full border border-line px-3 py-2 text-sm disabled:opacity-40">→</button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function DirectoryCategoriesBlock({ props }: { props: Record<string, unknown> }) {
  const directory = useDirectory();
  if (!directory) return null;
  return <div style={elementStyle(props)} className={`flex flex-wrap gap-2 ${str(props, "mobileClass")}`}>
    {directory.categories.filter((item) => item.tool_count > 0).map((item) => (
      <Link key={item.slug} href={`/tools/${item.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-medium text-ink-soft transition-all hover:border-accent hover:bg-accent-soft hover:text-accent">
        {item.name}<span className="font-semibold text-accent">{item.tool_count}</span>
      </Link>
    ))}
  </div>;
}
