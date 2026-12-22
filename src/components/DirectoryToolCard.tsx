import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { PRICING_LABELS } from "@/lib/directoryFields";

export type DirectoryToolCardData = {
  /** Only used for the "newest" sort on /tools; the card never shows it. */
  id?: number;
  slug: string;
  name: string;
  tagline: string | null;
  logo_url: string | null;
  pricing_type: string;
  category_slug?: string;
  category_name?: string;
  subcategory?: string | null;
  featured?: boolean;
  rating?: number | null;
};

export function StarRating({ rating, dark = false, size = "sm" }: {
  rating?: number | null;
  dark?: boolean;
  size?: "sm" | "lg";
}) {
  if (rating === null || rating === undefined || !Number.isFinite(Number(rating))) return null;
  const formatted = Number(rating).toFixed(1);
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${
        size === "lg" ? "text-base sm:text-lg" : "text-sm"
      } ${dark ? "text-paper" : "text-ink"}`}
    >
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className={`shrink-0 fill-amber-500 text-amber-500 ${size === "lg" ? "h-[18px] w-[18px]" : "h-4 w-4"}`}
      >
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.16 3.57a1 1 0 0 0 .95.69h3.753c.969 0 1.371 1.24.588 1.81l-3.037 2.206a1 1 0 0 0-.363 1.118l1.16 3.57c.3.921-.755 1.688-1.54 1.118l-3.037-2.206a1 1 0 0 0-1.175 0l-3.037 2.206c-.784.57-1.838-.197-1.539-1.118l1.16-3.57a1 1 0 0 0-.363-1.118L2.598 8.997c-.783-.57-.38-1.81.588-1.81h3.753a1 1 0 0 0 .95-.69l1.16-3.57Z" />
      </svg>
      <span>{formatted}</span>
    </span>
  );
}

export default function DirectoryToolCard({
  tool,
  variant = "grid",
  compareSelected,
  onToggleCompare,
}: {
  tool: DirectoryToolCardData;
  variant?: "grid" | "featured";
  compareSelected?: boolean;
  onToggleCompare?: () => void;
}) {
  const pricingLabel = PRICING_LABELS[tool.pricing_type] || tool.pricing_type;
  const href = `/tools/${tool.category_slug}/${tool.slug}`;

  return (
    <div
      className={`group flex min-h-48 flex-col rounded-2xl border bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-accent hover:shadow-[0_16px_36px_-12px_color-mix(in_srgb,var(--accent)_22%,transparent)] ${
        compareSelected ? "border-accent ring-2 ring-accent/20" : "border-line"
      }`}
    >
      <Link href={href} className="block flex-1">
        <div className="flex items-start gap-3">
          {tool.logo_url ? (
            <SafeImage
              src={tool.logo_url}
              alt={`${tool.name} logo`}
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-line bg-white object-contain p-1 transition-transform group-hover:scale-105"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent-soft font-display text-lg font-semibold text-accent"
            >
              {tool.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold leading-tight text-ink transition-colors group-hover:text-accent">
                  {tool.name}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <StarRating rating={tool.rating} />
                </div>
              </div>
              {variant === "featured" && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-on shadow-xs">
                  <span aria-hidden="true">★</span> Featured
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {variant === "featured" ? (
            <>
              {tool.category_name && (
                <span className="rounded-md border border-line bg-paper-soft px-2 py-0.5 text-xs font-medium text-ink-soft">
                  {tool.category_name}
                </span>
              )}
              <span className="rounded-md border border-accent/20 bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                {pricingLabel}
              </span>
            </>
          ) : (
            <>
              <span className="rounded-md border border-accent/20 bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                {pricingLabel}
              </span>
              {tool.category_name && (
                <span className="rounded-md border border-line bg-paper-soft px-2 py-0.5 text-xs font-medium text-ink-soft">
                  {tool.category_name}
                </span>
              )}
            </>
          )}
        </div>

        {tool.tagline && (
          <p className="mt-3 line-clamp-2 text-sm leading-5 text-ink-soft">{tool.tagline}</p>
        )}
      </Link>

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-transform group-hover:translate-x-0.5"
        >
          View details <span aria-hidden="true">→</span>
        </Link>
        {onToggleCompare && (
          <button
            type="button"
            onClick={onToggleCompare}
            aria-pressed={Boolean(compareSelected)}
            title={compareSelected ? `Remove ${tool.name} from comparison` : `Compare ${tool.name}`}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              compareSelected
                ? "border-accent bg-accent text-accent-on"
                : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent"
            }`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 3v18M3 7h18M6 7l-3 7h6l-3-7Zm12 0-3 7h6l-3-7Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {compareSelected ? "Added" : "Compare"}
          </button>
        )}
      </div>
    </div>
  );
}
