"use client";

import Link from "next/link";
import SafeImage from "@/components/SafeImage";

export type CompareTrayItem = {
  slug: string;
  name: string;
  logo_url: string | null;
};

export default function ToolCompareTray({
  categorySlug,
  categoryName,
  selected,
  onRemove,
  onClear,
}: {
  categorySlug: string;
  categoryName?: string;
  selected: CompareTrayItem[];
  onRemove: (slug: string) => void;
  onClear: () => void;
}) {
  if (selected.length === 0) return null;

  const compareHref = `/tools/${categorySlug}/compare?tools=${selected.map((t) => encodeURIComponent(t.slug)).sort().join(",")}`;

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-2xl border border-line bg-white/95 p-3 shadow-2xl backdrop-blur-md sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {selected.map((tool) => (
            <span
              key={tool.slug}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper-soft px-2.5 py-1 text-xs font-medium text-ink"
            >
              {tool.logo_url && (
                <SafeImage src={tool.logo_url} alt={`${tool.name} logo`} width={16} height={16} className="h-4 w-4 rounded-sm object-contain" />
              )}
              <span className="max-w-[120px] truncate">{tool.name}</span>
              <button
                type="button"
                onClick={() => onRemove(tool.slug)}
                aria-label={`Remove ${tool.name}`}
                className="ml-0.5 text-ink-soft hover:text-ink"
              >
                ×
              </button>
            </span>
          ))}
          {selected.length < 2 && (
            <span className="text-xs text-ink-soft">
              Pick 1 more {categoryName ? `${categoryName} ` : ""}tool to compare (up to 4)
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-ink-soft hover:text-ink"
          >
            Clear
          </button>
          {selected.length >= 2 ? (
            <Link
              href={compareHref}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-on shadow-sm transition-opacity hover:opacity-90"
            >
              Compare ({selected.length}) <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <span className="inline-flex cursor-not-allowed items-center rounded-full bg-line/70 px-4 py-2 text-xs font-semibold text-ink-soft">
              Compare ({selected.length}/2+)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
