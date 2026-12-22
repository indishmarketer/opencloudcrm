"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SafeImage from "@/components/SafeImage";
import BrandSelect from "@/components/BrandSelect";
import { StarRating } from "@/components/DirectoryToolCard";
import ToolShareButton from "@/components/ToolShareButton";
import {
  PRICING_LABELS,
  parseStructuredToolContent,
  type QuickDetailRow,
} from "@/lib/directoryFields";

export type CompareToolData = {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category_slug: string;
  category_name: string;
  subcategory: string | null;
  pricing_type: string;
  pricing_summary: string | null;
  website_url: string;
  logo_url: string | null;
  rating: number | null;
  highlights: string[];
  who_its_for: string[];
  limitations: string[];
  quick_details: QuickDetailRow[];
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

function cleanDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  }
}

export default function ToolComparisonMatrix({
  categorySlug,
  categoryName,
  allToolsInCategory,
  selectedSlugs,
}: {
  categorySlug: string;
  categoryName: string;
  allToolsInCategory: CompareToolData[];
  selectedSlugs: string[];
}) {
  const router = useRouter();

  const selectedTools = useMemo(() => {
    const valid = selectedSlugs
      .map((slug) => allToolsInCategory.find((t) => t.slug === slug))
      .filter((t): t is CompareToolData => Boolean(t));
    if (valid.length >= 2) return valid.slice(0, 4);
    if (valid.length === 1) {
      const other = allToolsInCategory.find((t) => t.slug !== valid[0].slug);
      return other ? [valid[0], other] : valid;
    }
    return allToolsInCategory.slice(0, Math.min(3, allToolsInCategory.length));
  }, [selectedSlugs, allToolsInCategory]);

  const enriched = useMemo(() => {
    return selectedTools.map((tool) => {
      const parsed = parseStructuredToolContent(tool);
      const pricingLabel = PRICING_LABELS[tool.pricing_type] || tool.pricing_type;
      const details: QuickDetailRow[] = Array.isArray(tool.quick_details) && tool.quick_details.length > 0
        ? tool.quick_details
        : [
            { label: "Pricing Model", value: parsed.pricingDetail || tool.pricing_summary || pricingLabel },
            ...(parsed.alternativesDetail ? [{ label: "Alternatives", value: parsed.alternativesDetail }] : []),
            { label: "Website", value: cleanDomain(tool.website_url) },
          ];
      return { tool, parsed, pricingLabel, details };
    });
  }, [selectedTools]);

  const topRating = useMemo(() => {
    const ratings = selectedTools.map((t) => t.rating).filter((r): r is number => r != null);
    return ratings.length > 0 ? Math.max(...ratings) : null;
  }, [selectedTools]);

  const allDetailLabels = useMemo(() => {
    const labels: string[] = [];
    for (const item of enriched) {
      for (const row of item.details) {
        if (!labels.includes(row.label)) labels.push(row.label);
      }
    }
    return labels;
  }, [enriched]);

  function updateSlugs(next: string[]) {
    const unique = [...new Set(next)].slice(0, 4).sort();
    router.replace(`/tools/${categorySlug}/compare?tools=${unique.map(encodeURIComponent).join(",")}`);
  }

  const sharePath = `/tools/${categorySlug}/compare?tools=${selectedTools
    .map((t) => encodeURIComponent(t.slug))
    .sort()
    .join(",")}`;
  const shareTitle = `${selectedTools.map((t) => t.name).join(" vs ")} — ${categoryName} Comparison`;

  const remainingOptions = allToolsInCategory
    .filter((t) => !selectedTools.some((s) => s.slug === t.slug))
    .map((t) => ({ value: t.slug, label: t.name }));

  if (allToolsInCategory.length < 2) {
    return (
      <div className="mt-6 rounded-2xl border border-line bg-white p-8 text-center shadow-xs">
        <p className="font-display text-lg font-semibold text-ink">Not enough tools in {categoryName} to compare yet</p>
        <p className="mt-2 text-sm text-ink-soft">Add at least two tools in this category to compare them side by side.</p>
        <Link href={`/tools/${categorySlug}`} className="mt-4 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on">
          Back to {categoryName}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Comparing:</span>
          {selectedTools.map((t) => (
            <span
              key={t.slug}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper-soft px-3 py-1 text-xs font-medium text-ink"
            >
              {t.logo_url && (
                <SafeImage src={t.logo_url} alt={`${t.name} logo`} width={16} height={16} className="h-4 w-4 rounded-sm object-contain" />
              )}
              <span>{t.name}</span>
              {selectedTools.length > 2 && (
                <button
                  type="button"
                  onClick={() => updateSlugs(selectedTools.filter((x) => x.slug !== t.slug).map((x) => x.slug))}
                  aria-label={`Remove ${t.name}`}
                  className="ml-0.5 text-ink-soft hover:text-ink"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          {selectedTools.length < 4 && remainingOptions.length > 0 && (
            <BrandSelect
              value=""
              onChange={(slug) => { if (slug) updateSlugs([...selectedTools.map((t) => t.slug), slug]); }}
              options={remainingOptions}
              placeholder="+ Add tool to compare"
              searchable
              searchPlaceholder={`Search ${categoryName}...`}
              className="w-full sm:w-56"
            />
          )}
          <ToolShareButton
            title={shareTitle}
            subtitle={`Share this side-by-side ${categoryName.toLowerCase()} comparison`}
            path={sharePath}
            variant="light"
            label="Share comparison"
          />
        </div>
      </div>

      {/* Side-by-side matrix */}
      <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-xs">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-paper-soft/40 align-top">
              <th className="w-44 p-5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Tool
              </th>
              {enriched.map(({ tool, pricingLabel }) => {
                const isBestRated = topRating != null && tool.rating === topRating;
                return (
                  <th key={tool.slug} className="min-w-[210px] border-l border-line p-5 align-top font-normal">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/tools/${tool.category_slug}/${tool.slug}`} className="group flex items-center gap-3">
                        {tool.logo_url ? (
                          <SafeImage
                            src={tool.logo_url}
                            alt={`${tool.name} logo`}
                            width={44}
                            height={44}
                            className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white object-contain p-1"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent-soft font-display text-base font-semibold text-accent">
                            {tool.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-display text-base font-semibold text-ink group-hover:text-accent">{tool.name}</p>
                          <span className="mt-1 inline-block rounded-md border border-accent/20 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                            {pricingLabel}
                          </span>
                        </div>
                      </Link>
                      {isBestRated && (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Top rated
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex gap-2">
                      <a
                        href={tool.website_url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="flex-1 rounded-lg bg-accent px-3 py-2 text-center text-xs font-semibold text-accent-on transition-opacity hover:opacity-90"
                      >
                        Visit Website ↗
                      </a>
                      <Link
                        href={`/tools/${tool.category_slug}/${tool.slug}`}
                        className="rounded-lg border border-line bg-white px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent"
                      >
                        Details
                      </Link>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-line">
            <tr>
              <td className="p-5 font-medium text-ink">Our Rating</td>
              {enriched.map(({ tool }) => (
                <td key={tool.slug} className="border-l border-line p-5">
                  {tool.rating != null ? <StarRating rating={tool.rating} /> : <span className="text-xs text-ink-soft">Not rated yet</span>}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-5 font-medium text-ink">Pricing</td>
              {enriched.map(({ tool, pricingLabel }) => (
                <td key={tool.slug} className="border-l border-line p-5 text-ink-soft">
                  <span className="font-medium text-ink">{tool.pricing_summary || pricingLabel}</span>
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-5 align-top font-medium text-ink">Overview</td>
              {enriched.map(({ tool, parsed }) => (
                <td key={tool.slug} className="border-l border-line p-5 align-top leading-6 text-ink-soft">
                  {parsed.aboutSummary || tool.tagline || "—"}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-5 align-top font-medium text-ink">What You Can Do</td>
              {enriched.map(({ tool, parsed }) => (
                <td key={tool.slug} className="border-l border-line p-5 align-top">
                  {parsed.highlights.length === 0 ? (
                    <span className="text-xs text-ink-soft">—</span>
                  ) : (
                    <ul className="space-y-2">
                      {parsed.highlights.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs leading-5 text-ink">
                          <span aria-hidden="true" className="mt-0.5 font-bold text-emerald-600">✓</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-5 align-top font-medium text-ink">Who It&apos;s For</td>
              {enriched.map(({ tool, parsed }) => (
                <td key={tool.slug} className="border-l border-line p-5 align-top">
                  <ul className="space-y-2">
                    {parsed.whoItsFor.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs leading-5 text-ink-soft">
                        <span aria-hidden="true" className="mt-0.5 font-bold text-emerald-600">✓</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-5 align-top font-medium text-ink">Limitations</td>
              {enriched.map(({ tool, parsed }) => (
                <td key={tool.slug} className="border-l border-line p-5 align-top">
                  <ul className="space-y-2">
                    {parsed.limitations.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs leading-5 text-ink-soft">
                        <span aria-hidden="true" className="mt-0.5 text-amber-600">⚠</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>

            {allDetailLabels.map((label) => (
              <tr key={label}>
                <td className="p-5 align-top font-medium text-ink">{label}</td>
                {enriched.map(({ tool, details }) => {
                  const row = details.find((d) => d.label === label);
                  return (
                    <td key={tool.slug} className="border-l border-line p-5 align-top text-xs leading-5 text-ink-soft">
                      {row?.value || "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
