import { NextRequest } from "next/server";
import { buildSafe } from "@/lib/db";
import { listCategories, listPublishedTools } from "@/lib/directory";
import { PRICING_LABELS } from "@/lib/directoryFields";
import { renderCompareOgCard, renderDirectoryOgCard, safeOgLogoDataUrl } from "@/lib/toolsOgImage";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categorySlug = (searchParams.get("category") || "").trim().toLowerCase();
  const rawTools = (searchParams.get("tools") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const [categories, categoryTools] = await buildSafe(
    () =>
      Promise.all([
        listCategories(),
        categorySlug ? listPublishedTools({ category: categorySlug }) : Promise.resolve([]),
      ]),
    [[], []] as [Awaited<ReturnType<typeof listCategories>>, Awaited<ReturnType<typeof listPublishedTools>>],
  );

  const category = categories.find((c) => c.slug === categorySlug);
  const matched = rawTools
    .map((slug) => categoryTools.find((t) => t.slug === slug))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const chosen = matched.length >= 2 ? matched : categoryTools.slice(0, 3);

  const response =
    category && chosen.length >= 2
      ? renderCompareOgCard({
          categoryName: category.name,
          tools: await Promise.all(
            chosen.map(async (t) => ({
              name: t.name,
              rating: t.rating,
              pricingLabel: PRICING_LABELS[t.pricing_type] || t.pricing_type,
              logoDataUrl: await safeOgLogoDataUrl(t.logo_url),
            })),
          ),
        })
      : renderDirectoryOgCard({
          eyebrow: "Side-by-Side Comparison",
          title: category ? `Compare ${category.name}` : "Compare Software & AI Tools",
          subtitle: "Pricing, capabilities, fit, and honest limitations compared side by side.",
          dark: true,
        });

  response.headers.set("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
  return response;
}
