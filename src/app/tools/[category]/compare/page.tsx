import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { listCategories, listPublishedTools } from "@/lib/directory";
import { getPublishedPage } from "@/lib/sitePages";
import ToolComparisonMatrix from "@/components/ToolComparisonMatrix";
import SubmitToolCta from "@/components/SubmitToolCta";
import { SITE_NAME } from "@/config/brand";

export const revalidate = 300;

async function getCategory(slug: string) {
  const categories = await listCategories();
  return categories.find((c) => c.slug === slug) || null;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ tools?: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const { tools: toolsParam } = await searchParams;
  const category = await getCategory(slug);
  if (!category) return {};

  const allTools = await listPublishedTools({ category: slug });
  const requested = (toolsParam || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const matched = requested
    .map((s) => allTools.find((t) => t.slug === s))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const title =
    matched.length >= 2
      ? `Compare ${matched.map((t) => t.name).join(" vs ")} — ${category.name}`
      : `Compare ${category.name} Tools`;
  const description =
    matched.length >= 2
      ? `Side-by-side comparison of ${matched.map((t) => t.name).join(", ")}: pricing, features, who each tool is for, and limitations.`
      : `Compare the top ${category.name.toLowerCase()} side by side on ${SITE_NAME}.`;

  return {
    title,
    description,
    alternates: { canonical: `/tools/${slug}/compare` },
    robots: { index: false, follow: true },
  };
}

export default async function DirectoryCategoryComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ tools?: string }>;
}) {
  if (!(await getPublishedPage("/tools"))) notFound();
  const { category: categorySlug } = await params;
  const { tools: toolsParam } = await searchParams;
  const category = await getCategory(categorySlug);
  if (!category) notFound();

  const allTools = await listPublishedTools({ category: categorySlug });
  const selectedSlugs = (toolsParam || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-ink-soft">
          <Link
            href="/tools"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Tools Home
          </Link>
          <span>/</span>
          <Link href={`/tools/${category.slug}`} className="hover:text-ink">
            {category.name}
          </Link>
          <span>/</span>
          <span className="text-ink">Compare</span>
        </div>
      </div>

      <h1 className="mt-5 font-display text-3xl font-bold text-ink sm:text-4xl">
        Compare {category.name}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft sm:text-base">
        Compare tools in {category.name} side by side across rating, pricing, capabilities, fit, and limitations.
      </p>

      <div className="mt-8">
        <ToolComparisonMatrix
          categorySlug={category.slug}
          categoryName={category.name}
          allToolsInCategory={allTools.map((t) => ({
            id: t.id,
            slug: t.slug,
            name: t.name,
            tagline: t.tagline,
            description: t.description,
            category_slug: t.category_slug || category.slug,
            category_name: t.category_name || category.name,
            subcategory: t.subcategory,
            pricing_type: t.pricing_type,
            pricing_summary: t.pricing_summary,
            website_url: t.website_url,
            logo_url: t.logo_url,
            rating: t.rating,
            highlights: t.highlights,
            who_its_for: t.who_its_for,
            limitations: t.limitations,
            quick_details: t.quick_details,
            verified_at: t.verified_at,
            created_at: t.created_at,
            updated_at: t.updated_at,
          }))}
          selectedSlugs={selectedSlugs}
        />
      </div>

      <SubmitToolCta variant="wide" className="mt-14" />
    </div>
  );
}
