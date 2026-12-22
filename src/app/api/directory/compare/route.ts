import { NextRequest, NextResponse } from "next/server";
import { listCategories, listPublishedTools } from "@/lib/directory";

/** Public comparison endpoint: returns validated published tools belonging to
 * the same category so only same-category tools can be compared together. */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const categorySlug = (searchParams.get("category") || "").trim();
  if (!categorySlug) {
    return NextResponse.json({ error: "Provide a category slug." }, { status: 400 });
  }

  const categories = await listCategories();
  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  const categoryTools = await listPublishedTools({ category: categorySlug });
  const requested = (searchParams.get("tools") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const selected = requested.length > 0
    ? requested
        .map((slug) => categoryTools.find((t) => t.slug === slug))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
    : categoryTools.slice(0, 3);

  return NextResponse.json({
    category,
    tools: selected,
    available: categoryTools.map((t) => ({
      slug: t.slug,
      name: t.name,
      logo_url: t.logo_url,
      rating: t.rating,
      pricing_type: t.pricing_type,
    })),
  });
}
