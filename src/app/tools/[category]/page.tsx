import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_NAME, OG_LOCALE } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { listCategories, listPublishedTools } from "@/lib/directory";
import CategoryToolsGrid from "@/components/CategoryToolsGrid";
import SubmitToolCta from "@/components/SubmitToolCta";
import { getPublishedPage } from "@/lib/sitePages";
import { seoTitle } from "@/lib/seoTitle";

export const revalidate = 300;

async function getCategory(slug: string) {
  const categories = await listCategories();
  return categories.find((c) => c.slug === slug) || null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const category = await getCategory(slug);
  if (!category) return {};
  const tools = await listPublishedTools({ category: slug });
  const description =
    category.description || `Compare the best ${category.name.toLowerCase()} for marketers, coaches, and small businesses.`;
  const canonicalPath = `/tools/${slug}`;
  const ogImageUrl = `/tools/${slug}/opengraph-image`;
  const title = `${category.name}: Compare the Best Options`;
  return {
    title: seoTitle(title),
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: "website",
      title: category.name,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      locale: OG_LOCALE,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: category.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
    // An empty category is a thin page. Keep it out of search until it has tools.
    ...(tools.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function DirectoryCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ subcategory?: string }>;
}) {
  if (!(await getPublishedPage("/tools"))) notFound();
  const { category: slug } = await params;
  const { subcategory: activeSubcategory } = await searchParams;
  const category = await getCategory(slug);
  if (!category) notFound();

  const allTools = await listPublishedTools({ category: slug });
  const subcategories = Array.from(new Set(allTools.map((t) => t.subcategory).filter(Boolean))) as string[];
  const tools = activeSubcategory ? allTools.filter((t) => t.subcategory === activeSubcategory) : allTools;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tools Directory", item: `${SITE_URL}/tools` },
          { "@type": "ListItem", position: 3, name: category.name, item: `${SITE_URL}/tools/${slug}` },
        ],
      },
      {
        "@type": "CollectionPage",
        name: category.name,
        ...(category.description ? { description: category.description } : {}),
        url: `${SITE_URL}/tools/${slug}`,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: tools.length,
          itemListElement: tools.map((t, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/tools/${slug}/${t.slug}`,
            name: t.name,
          })),
        },
      },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <p className="text-sm text-ink-soft">
        <Link href="/tools" className="hover:text-ink">
          Tools Directory
        </Link>{" "}
        / {category.name}
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold">{category.name}</h1>
      {category.description && <p className="mt-3 max-w-2xl text-ink-soft">{category.description}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {allTools.length} {allTools.length === 1 ? "tool" : "tools"} listed.{" "}
          <Link href="/tools/submit" className="underline hover:text-ink">
            Submit your tool
          </Link>
        </p>
        {tools.length >= 2 && (
          <Link
            href={`/tools/${slug}/compare`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink shadow-xs transition-colors hover:border-accent hover:text-accent"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 3v18M3 7h18M6 7l-3 7h6l-3-7Zm12 0-3 7h6l-3-7Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Compare {category.name}
          </Link>
        )}
      </div>

      {subcategories.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={`/tools/${slug}`}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
              !activeSubcategory ? "border-accent bg-accent text-accent-on shadow-sm" : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent"
            }`}
          >
            All
          </Link>
          {subcategories.map((s) => (
            <Link
              key={s}
              href={`/tools/${slug}?subcategory=${encodeURIComponent(s)}`}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                activeSubcategory === s ? "border-accent bg-accent text-accent-on shadow-sm" : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent"
              }`}
            >
              {s}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-10">
        {tools.length === 0 ? (
          <p className="text-sm text-ink-soft">No tools in this category yet.</p>
        ) : (
          <CategoryToolsGrid
            categorySlug={slug}
            categoryName={category.name}
            tools={tools.map((t) => ({
              id: t.id,
              slug: t.slug,
              name: t.name,
              tagline: t.tagline,
              logo_url: t.logo_url,
              pricing_type: t.pricing_type,
              category_slug: t.category_slug,
              category_name: t.category_name,
              subcategory: t.subcategory,
              featured: t.featured,
              rating: t.rating,
            }))}
          />
        )}
      </div>

      <SubmitToolCta variant="wide" className="mt-16" />
    </div>
  );
}
