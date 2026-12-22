import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { listCategories, listPublishedTools } from "@/lib/directory";
import { getPublishedPage } from "@/lib/sitePages";
import ToolComparisonMatrix from "@/components/ToolComparisonMatrix";
import SubmitToolCta from "@/components/SubmitToolCta";
import { SITE_NAME, OG_LOCALE } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { serializeJsonLd } from "@/lib/jsonLd";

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
  const sortedSlugs = Array.from(new Set(matched.map((t) => t.slug))).sort();

  const title =
    matched.length >= 2
      ? `${matched.map((t) => t.name).join(" vs ")} — ${category.name} Comparison`
      : `Compare ${category.name} Tools`;
  const description =
    matched.length >= 2
      ? `Side-by-side comparison of ${matched.map((t) => t.name).join(", ")}: pricing, ratings, features, who each tool is for, and limitations.`
      : `Compare the top ${category.name.toLowerCase()} side by side on ${SITE_NAME}.`;
  const canonicalUrl =
    matched.length >= 2
      ? `/tools/${slug}/compare?tools=${sortedSlugs.map(encodeURIComponent).join(",")}`
      : `/tools/${slug}/compare`;
  const ogImageUrl =
    matched.length >= 2
      ? `/api/og/tools/compare?category=${encodeURIComponent(slug)}&tools=${encodeURIComponent(sortedSlugs.join(","))}`
      : `/tools/${slug}/compare/opengraph-image`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    robots: { index: matched.length >= 2, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      locale: OG_LOCALE,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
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

  const matched = selectedSlugs
    .map((s) => allTools.find((t) => t.slug === s))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const schemaTools =
    matched.length >= 2
      ? matched.slice(0, 4)
      : matched.length === 1
        ? [matched[0], ...allTools.filter((t) => t.slug !== matched[0].slug).slice(0, 1)]
        : allTools.slice(0, 3);
  const canonicalUrl =
    matched.length >= 2
      ? `${SITE_URL}/tools/${category.slug}/compare?tools=${Array.from(new Set(matched.map((t) => t.slug))).sort().map(encodeURIComponent).join(",")}`
      : `${SITE_URL}/tools/${category.slug}/compare`;
  const pageTitle =
    schemaTools.length >= 2
      ? `Compare ${schemaTools.map((t) => t.name).join(" vs ")} — ${category.name}`
      : `Compare ${category.name}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tools Directory", item: `${SITE_URL}/tools` },
          { "@type": "ListItem", position: 3, name: category.name, item: `${SITE_URL}/tools/${category.slug}` },
          { "@type": "ListItem", position: 4, name: "Compare", item: canonicalUrl },
        ],
      },
      {
        "@type": "ItemList",
        name: pageTitle,
        url: canonicalUrl,
        numberOfItems: schemaTools.length,
        itemListElement: schemaTools.map((t, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "SoftwareApplication",
            name: t.name,
            url: `${SITE_URL}/tools/${category.slug}/${t.slug}`,
            applicationCategory: category.name,
            operatingSystem: "Web",
            ...(t.logo_url ? { image: t.logo_url } : {}),
            ...(t.rating != null
              ? {
                  aggregateRating: {
                    "@type": "AggregateRating",
                    ratingValue: Number(t.rating),
                    bestRating: 5,
                    worstRating: 1,
                    ratingCount: Math.max(1, Number(t.review_count) || 1),
                  },
                }
              : {}),
          },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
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
