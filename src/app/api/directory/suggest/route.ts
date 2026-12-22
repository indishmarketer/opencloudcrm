import { NextRequest, NextResponse } from "next/server";
import { listCategoriesWithCounts, listPublishedTools } from "@/lib/directory";
import {
  buildDirectorySuggestions,
  type SearchCatalogCategory,
  type SearchCatalogTool,
} from "@/lib/directorySearchSuggest";

export const dynamic = "force-dynamic";

/**
 * Live catalog + autocomplete suggestions for both the main /tools search bar
 * and individual tool pages' quick nav search bar. Queries PostgreSQL directly
 * so newly published tools and categories show up immediately even before ISR
 * revalidation runs.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";

  const [rawTools, rawCategories] = await Promise.all([
    listPublishedTools(),
    listCategoriesWithCounts(),
  ]);

  const tools: SearchCatalogTool[] = rawTools.map((t) => ({
    slug: t.slug,
    name: t.name,
    tagline: t.tagline,
    category_slug: t.category_slug || "",
    category_name: t.category_name || "",
    subcategory: t.subcategory,
    pricing_type: t.pricing_type,
    logo_url: t.logo_url,
    featured: t.featured,
    rating: t.rating,
  }));

  const categories: SearchCatalogCategory[] = rawCategories
    .filter((c) => c.tool_count > 0)
    .map((c) => ({
      slug: c.slug,
      name: c.name,
      tool_count: c.tool_count,
    }));

  const suggestions = buildDirectorySuggestions(q, tools, categories);

  return NextResponse.json(
    { tools, categories, suggestions },
    { headers: { "Cache-Control": "no-store" } },
  );
}
