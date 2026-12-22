import { buildSafe } from "@/lib/db";
import { getPublishedToolBySlug } from "@/lib/directory";
import { PRICING_LABELS } from "@/lib/directoryFields";
import { OG_SIZE, renderDirectoryOgCard, safeOgLogoDataUrl } from "@/lib/toolsOgImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Tool Overview, Rating & Alternatives";
export const revalidate = 300;

export default async function Image({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const tool = await buildSafe(() => getPublishedToolBySlug(slug), null);
  if (!tool || tool.category_slug !== category) {
    return renderDirectoryOgCard({
      eyebrow: "Tools Directory",
      title: "Reviewed Software & AI Tool",
      dark: true,
    });
  }

  const logoDataUrl = await safeOgLogoDataUrl(tool.logo_url);
  const pricingLabel = PRICING_LABELS[tool.pricing_type] || tool.pricing_type;
  const badges = [
    tool.category_name || "Software",
    tool.pricing_summary || pricingLabel,
    tool.rating != null ? `★ ${Number(tool.rating).toFixed(1)} / 5` : "",
  ].filter(Boolean);

  return renderDirectoryOgCard({
    eyebrow: tool.category_name || "Tools Directory",
    title: tool.name,
    subtitle: tool.tagline || tool.description,
    badges,
    logoDataUrl,
    initialLetter: tool.name,
    dark: true,
  });
}
