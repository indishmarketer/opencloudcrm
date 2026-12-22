import { serializeJsonLd } from "@/lib/jsonLd";
import { listCategoriesWithCounts, listPublishedTools } from "@/lib/directory";
import { heroLogoWindow } from "@/lib/directoryHero";
import { getDirectoryListingPrice, formatListingPrice } from "@/lib/directoryListingPrice";
import type { PageBlock } from "@/lib/pageBlocks";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { DirectoryProvider } from "@/components/DirectoryBlocks";
import PageBlocks from "@/components/pageBlocks/PageBlocks";
import SubmitToolCta from "@/components/SubmitToolCta";

export default async function ToolsDirectoryContent({ blocks, pricing, category, query }: {
  blocks: PageBlock[];
  pricing?: string;
  category?: string;
  query?: string;
}) {
  const [categories, tools, listingPrice] = await Promise.all([
    listCategoriesWithCounts(), listPublishedTools(), getDirectoryListingPrice(),
  ]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tools Directory", item: `${SITE_URL}/tools` },
        ],
      },
      {
        "@type": "CollectionPage",
        name: "Tools & Software Directory",
        description:
          "Browse reviewed AI tools, automation platforms, CRMs, and marketing software sorted by category and pricing.",
        url: `${SITE_URL}/tools`,
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/tools?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: tools.length,
          itemListElement: tools.map((tool, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE_URL}/tools/${tool.category_slug}/${tool.slug}`,
            name: tool.name,
          })),
        },
      },
    ],
  };
  const data = {
    tools: tools.map((tool) => ({
      id: tool.id, slug: tool.slug, name: tool.name, tagline: tool.tagline,
      logo_url: tool.logo_url, pricing_type: tool.pricing_type,
      category_slug: tool.category_slug, category_name: tool.category_name,
      subcategory: tool.subcategory, featured: tool.featured,
      rating: tool.rating, review_count: tool.review_count,
    })),
    categories: categories.map((item) => ({ slug: item.slug, name: item.name, tool_count: item.tool_count })),
    heroLogos: heroLogoWindow(tools),
    priceLabel: formatListingPrice(listingPrice.usd, "USD"),
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    <DirectoryProvider data={data} initialPricing={pricing} initialCategory={category} initialQuery={query}>
      <PageBlocks blocks={blocks} />
    </DirectoryProvider>
    <div className="mx-auto max-w-6xl px-6 pb-16">
      <SubmitToolCta variant="wide" />
    </div>
  </>;
}
