"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import SafeImage from "@/components/SafeImage";
import AnchoredPopover from "@/components/AnchoredPopover";
import { PRICING_LABELS } from "@/lib/directoryFields";
import {
  buildDirectorySuggestions,
  type DirectorySuggestion,
  type SearchCatalogCategory,
  type SearchCatalogTool,
} from "@/lib/directorySearchSuggest";

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(q.toLowerCase());
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-accent-soft px-0.5 font-semibold text-ink">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

/**
 * Shared YouTube/Google-style live search bar + suggestion popover used by
 * both the main /tools hero search bar and the top search bar on individual
 * tool pages (/tools/[category]/[slug]).
 *
 * Suggestions are computed instantaneously from the SSR catalog and silently
 * refreshed from /api/directory/suggest on focus so newly published tools and
 * categories show up dynamically without waiting for page cache revalidation.
 */
export default function DirectorySearchSuggest({
  inputId,
  ariaLabel = "Search tools, categories, or use cases",
  placeholder = "Search tools, categories, or use cases...",
  value,
  onChange,
  onSearchSubmit,
  onQueryPick,
  onCategoryPick,
  onToolPick,
  tools,
  categories,
  variant = "compact",
  className = "",
  boxClassName = "",
  boxStyle,
  inputStyle,
  inputClassName = "",
  iconClassName = "h-4 w-4 shrink-0 text-ink-soft",
  clearButtonClassName = "shrink-0 px-1.5 text-xs text-ink-soft hover:text-ink",
  rightSlot,
}: {
  inputId: string;
  ariaLabel?: string;
  placeholder?: string;
  value: string;
  onChange: (next: string) => void;
  onSearchSubmit: (query: string) => void;
  onQueryPick?: (query: string) => void;
  onCategoryPick?: (slug: string, name: string) => void;
  onToolPick?: (tool: { slug: string; categorySlug: string }) => void;
  tools: SearchCatalogTool[];
  categories: SearchCatalogCategory[];
  variant?: "hero" | "compact";
  className?: string;
  boxClassName?: string;
  boxStyle?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
  inputClassName?: string;
  iconClassName?: string;
  clearButtonClassName?: string;
  rightSlot?: React.ReactNode;
}) {
  const router = useRouter();
  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [liveCatalog, setLiveCatalog] = useState<{
    tools: SearchCatalogTool[];
    categories: SearchCatalogCategory[];
  } | null>(null);
  const fetchedRef = useRef(false);

  const catalogTools = liveCatalog?.tools ?? tools;
  const catalogCategories = liveCatalog?.categories ?? categories;

  const suggestions = useMemo(
    () =>
      buildDirectorySuggestions(value, catalogTools, catalogCategories, {
        maxQueries: 2,
        maxCategories: 2,
        maxTools: variant === "hero" ? 6 : 5,
      }),
    [value, catalogTools, catalogCategories, variant],
  );

  function refreshCatalogOnce() {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetch("/api/directory/suggest", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.tools) && Array.isArray(data.categories)) {
          setLiveCatalog({ tools: data.tools, categories: data.categories });
        }
      })
      .catch(() => {
        // Keep using initial SSR catalog if network fetch fails
      });
  }

  function activateSuggestion(item: DirectorySuggestion) {
    setOpen(false);
    setActiveIndex(-1);

    if (item.kind === "query") {
      if (onQueryPick) {
        onQueryPick(item.query);
      } else {
        onChange(item.query);
        router.push(`/tools?q=${encodeURIComponent(item.query)}`);
      }
      return;
    }

    if (item.kind === "category") {
      if (onCategoryPick) {
        onCategoryPick(item.slug, item.label);
      } else {
        router.push(`/tools/${item.slug}`);
      }
      return;
    }

    if (onToolPick) {
      onToolPick({ slug: item.slug, categorySlug: item.categorySlug });
    } else if (item.categorySlug) {
      router.push(`/tools/${item.categorySlug}/${item.slug}`);
    } else {
      router.push(`/tools?q=${encodeURIComponent(item.label)}`);
    }
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (open && activeIndex >= 0 && suggestions[activeIndex]) {
      activateSuggestion(suggestions[activeIndex]);
      return;
    }
    setOpen(false);
    setActiveIndex(-1);
    onSearchSubmit(value.trim());
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
      refreshCatalogOnce();
      return;
    }
    if (!open || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1 >= suggestions.length ? 0 : prev + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const isEmpty = value.trim().length === 0;
  const listboxId = `${inputId}-suggestions`;

  return (
    <div ref={anchorRef} className={`relative min-w-0 ${className}`}>
      <form onSubmit={handleFormSubmit} role="search" className="min-w-0">
        <div className={boxClassName} style={boxStyle}>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={iconClassName}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
          </svg>
          <label className="sr-only" htmlFor={inputId}>
            {ariaLabel}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              open && activeIndex >= 0 && suggestions[activeIndex]
                ? `${inputId}-opt-${suggestions[activeIndex].id}`
                : undefined
            }
            autoComplete="off"
            value={value}
            onFocus={() => {
              setOpen(true);
              refreshCatalogOnce();
            }}
            onChange={(event) => {
              onChange(event.target.value);
              setOpen(true);
              setActiveIndex(-1);
              refreshCatalogOnce();
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            style={inputStyle}
            className={inputClassName}
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setActiveIndex(-1);
                setOpen(true);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className={clearButtonClassName}
            >
              Clear
            </button>
          )}
          {rightSlot}
        </div>
      </form>

      <AnchoredPopover
        anchor={anchorRef}
        open={open}
        onClose={() => {
          setOpen(false);
          setActiveIndex(-1);
        }}
        width="match"
        align="start"
        className="rounded-2xl border-line bg-white p-1.5 text-ink shadow-2xl"
      >
        <div id={listboxId} role="listbox" aria-label="Search suggestions">
          {suggestions.length === 0 ? (
            <p className="px-3.5 py-3 text-xs text-ink-soft">
              No matching tools or categories found for &ldquo;{value.trim()}&rdquo;.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
                <span>{isEmpty ? "Popular & Featured" : "Suggestions"}</span>
                <span className="hidden font-normal normal-case tracking-normal sm:inline">
                  ↑↓ select · Enter open
                </span>
              </div>

              <ul className="space-y-0.5">
                {suggestions.map((item, index) => {
                  const active = index === activeIndex;
                  const rowClass = `flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                    active ? "bg-accent-soft/75 text-ink" : "text-ink hover:bg-paper-soft/80"
                  }`;

                  if (item.kind === "query") {
                    return (
                      <li key={item.id} role="option" id={`${inputId}-opt-${item.id}`} aria-selected={active}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => activateSuggestion(item)}
                          className={rowClass}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-paper-soft text-ink-soft">
                            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                              <circle cx="11" cy="11" r="7" />
                              <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
                            </svg>
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm">
                            <HighlightMatch text={item.label} query={value} />
                          </span>
                          {item.subtitle && (
                            <span className="shrink-0 text-xs text-ink-soft">{item.subtitle}</span>
                          )}
                        </button>
                      </li>
                    );
                  }

                  if (item.kind === "category") {
                    return (
                      <li key={item.id} role="option" id={`${inputId}-opt-${item.id}`} aria-selected={active}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => activateSuggestion(item)}
                          className={rowClass}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            <HighlightMatch text={item.label} query={value} />
                          </span>
                          <span className="shrink-0 rounded-full border border-line bg-paper-soft px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                            Category · {item.toolCount}
                          </span>
                        </button>
                      </li>
                    );
                  }

                  const pricingLabel = item.pricingType
                    ? PRICING_LABELS[item.pricingType] || item.pricingType
                    : null;

                  return (
                    <li key={item.id} role="option" id={`${inputId}-opt-${item.id}`} aria-selected={active}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => activateSuggestion(item)}
                        className={rowClass}
                      >
                        {item.logoUrl ? (
                          <SafeImage
                            src={item.logoUrl}
                            alt={`${item.label} logo`}
                            width={28}
                            height={28}
                            className="h-7 w-7 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5"
                          />
                        ) : (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-xs font-semibold text-accent">
                            {item.label.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            <HighlightMatch text={item.label} query={value} />
                          </p>
                          {item.tagline && (
                            <p className="truncate text-xs text-ink-soft">
                              <HighlightMatch text={item.tagline} query={value} />
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-ink-soft">
                          {item.rating != null && (
                            <span className="hidden items-center gap-0.5 font-medium text-ink sm:inline-flex">
                              <span className="text-amber-500">★</span>
                              {item.rating.toFixed(1)}
                            </span>
                          )}
                          {item.categoryName && (
                            <span className="hidden rounded-md border border-line bg-paper-soft/70 px-1.5 py-0.5 sm:inline-block">
                              {item.categoryName}
                            </span>
                          )}
                          {pricingLabel && variant === "hero" && (
                            <span className="hidden rounded-md border border-line px-1.5 py-0.5 md:inline-block">
                              {pricingLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </AnchoredPopover>
    </div>
  );
}
