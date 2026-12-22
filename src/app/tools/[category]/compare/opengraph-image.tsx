import { buildSafe } from "@/lib/db";
import { listCategories, listPublishedTools } from "@/lib/directory";
import { PRICING_LABELS } from "@/lib/directoryFields";
import { OG_SIZE, renderCompareOgCard, renderDirectoryOgCard, safeOgLogoDataUrl } from "@/lib/toolsOgImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Compare Tools Side by Side";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ category: string }> }) {
  const { category: slug } = await params;
  const [categories, tools] = await buildSafe(
    () => Promise.all([listCategories(), listPublishedTools({ category: slug })]),
    [[], []] as [Awaited<ReturnType<typeof listCategories>>, Awaited<ReturnType<typeof listPublishedTools>>],
  );
  const category = categories.find((c) => c.slug === slug);
  const top = tools.slice(0, 3);

  if (!category || top.length < 2) {
    return renderDirectoryOgCard({
      eyebrow: "Side-by-Side Comparison",
      title: category ? `Compare ${category.name}` : "Compare Software & AI Tools",
      subtitle: "Compare pricing, ratings, capabilities, and limitations side by side.",
      dark: true,
    });
  }

  const logos = await Promise.all(top.map((t) => safeOgLogoDataUrl(t.logo_url)));
  return renderCompareOgCard({
    categoryName: category.name,
    tools: top.map((t, idx) => ({
      name: t.name,
      rating: t.rating,
      pricingLabel: PRICING_LABELS[t.pricing_type] || t.pricing_type,
      logoDataUrl: logos[idx] || null,
    })),
  });
}
