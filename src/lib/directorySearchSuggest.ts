export type SearchCatalogTool = {
  slug: string;
  name: string;
  tagline?: string | null;
  category_slug?: string | null;
  category_name?: string | null;
  subcategory?: string | null;
  pricing_type?: string | null;
  logo_url?: string | null;
  featured?: boolean | null;
  rating?: number | null;
};

export type SearchCatalogCategory = {
  slug: string;
  name: string;
  tool_count: number;
};

export type DirectorySuggestion =
  | {
      kind: "query";
      id: string;
      query: string;
      label: string;
      subtitle?: string;
    }
  | {
      kind: "category";
      id: string;
      slug: string;
      label: string;
      toolCount: number;
    }
  | {
      kind: "tool";
      id: string;
      slug: string;
      categorySlug: string;
      categoryName: string;
      label: string;
      tagline: string | null;
      logoUrl: string | null;
      pricingType: string | null;
      rating: number | null;
    };

function wordStartsWith(haystack: string, needle: string): boolean {
  const words = haystack.split(/[\s\-_/&.,]+/).filter(Boolean);
  return words.some((word) => word.startsWith(needle));
}

function scoreTextMatch(text: string | null | undefined, q: string, weights: [number, number, number, number]): number {
  if (!text) return 0;
  const lower = text.trim().toLowerCase();
  if (!lower) return 0;
  if (lower === q) return weights[0];
  if (lower.startsWith(q)) return weights[1];
  if (wordStartsWith(lower, q)) return weights[2];
  if (lower.includes(q)) return weights[3];
  return 0;
}

function scoreTool(tool: SearchCatalogTool, q: string): number {
  const nameScore = scoreTextMatch(tool.name, q, [200, 150, 120, 85]);
  const subScore = scoreTextMatch(tool.subcategory, q, [95, 80, 65, 45]);
  const catScore = scoreTextMatch(tool.category_name, q, [80, 65, 50, 35]);
  const tagScore = scoreTextMatch(tool.tagline, q, [55, 45, 35, 25]);
  const best = Math.max(nameScore, subScore, catScore, tagScore);
  if (best === 0) return 0;
  const featuredBoost = tool.featured ? 8 : 0;
  const ratingBoost = typeof tool.rating === "number" ? tool.rating : 0;
  return best + featuredBoost + ratingBoost;
}

/**
 * Builds YouTube/Google-style autocomplete suggestions dynamically from the
 * live published tools and categories catalog.
 *
 * Empty query -> popular/featured tools and top active categories.
 * Non-empty query -> ranked keyword queries, matching categories, and tools.
 */
export function buildDirectorySuggestions(
  rawQuery: string,
  tools: SearchCatalogTool[],
  categories: SearchCatalogCategory[],
  opts: { maxQueries?: number; maxCategories?: number; maxTools?: number } = {},
): DirectorySuggestion[] {
  const maxQueries = opts.maxQueries ?? 2;
  const maxCategories = opts.maxCategories ?? 2;
  const maxTools = opts.maxTools ?? 6;

  const trimmed = rawQuery.trim();
  const activeCategories = categories.filter((c) => c.tool_count > 0);

  if (!trimmed) {
    const topCats: DirectorySuggestion[] = [...activeCategories]
      .sort((a, b) => b.tool_count - a.tool_count || a.name.localeCompare(b.name))
      .slice(0, 3)
      .map((c) => ({
        kind: "category",
        id: `cat:${c.slug}`,
        slug: c.slug,
        label: c.name,
        toolCount: c.tool_count,
      }));

    const topTools: DirectorySuggestion[] = [...tools]
      .sort(
        (a, b) =>
          Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
          (b.rating ?? -1) - (a.rating ?? -1) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 5)
      .map((t) => ({
        kind: "tool",
        id: `tool:${t.slug}`,
        slug: t.slug,
        categorySlug: t.category_slug || "",
        categoryName: t.category_name || "",
        label: t.name,
        tagline: t.tagline ?? null,
        logoUrl: t.logo_url ?? null,
        pricingType: t.pricing_type ?? null,
        rating: t.rating ?? null,
      }));

    return [...topTools, ...topCats];
  }

  const q = trimmed.toLowerCase();

  const matchedCats = activeCategories
    .map((c) => ({
      cat: c,
      score: scoreTextMatch(c.name, q, [130, 105, 85, 55]),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.cat.tool_count - a.cat.tool_count || a.cat.name.localeCompare(b.cat.name))
    .slice(0, maxCategories)
    .map(
      ({ cat }): DirectorySuggestion => ({
        kind: "category",
        id: `cat:${cat.slug}`,
        slug: cat.slug,
        label: cat.name,
        toolCount: cat.tool_count,
      }),
    );

  const scoredTools = tools
    .map((t) => ({ tool: t, score: scoreTool(t, q) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));

  const matchedTools: DirectorySuggestion[] = scoredTools.slice(0, maxTools).map(({ tool }) => ({
    kind: "tool",
    id: `tool:${tool.slug}`,
    slug: tool.slug,
    categorySlug: tool.category_slug || "",
    categoryName: tool.category_name || "",
    label: tool.name,
    tagline: tool.tagline ?? null,
    logoUrl: tool.logo_url ?? null,
    pricingType: tool.pricing_type ?? null,
    rating: tool.rating ?? null,
  }));

  // Dynamic keyword/use-case completions mined from active subcategories
  const seenKeywords = new Set<string>([
    ...matchedCats.map((c) => c.label.toLowerCase()),
  ]);
  const subcategoryCounts = new Map<string, number>();
  for (const t of tools) {
    const sub = t.subcategory?.trim();
    if (!sub) continue;
    if (scoreTextMatch(sub, q, [100, 80, 60, 40]) > 0) {
      subcategoryCounts.set(sub, (subcategoryCounts.get(sub) || 0) + 1);
    }
  }

  const querySuggestions: DirectorySuggestion[] = [];
  const sortedSubs = [...subcategoryCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  for (const [sub, count] of sortedSubs) {
    if (querySuggestions.length >= maxQueries) break;
    if (seenKeywords.has(sub.toLowerCase())) continue;
    seenKeywords.add(sub.toLowerCase());
    querySuggestions.push({
      kind: "query",
      id: `q:sub:${sub}`,
      query: sub,
      label: sub,
      subtitle: `${count} ${count === 1 ? "tool" : "tools"}`,
    });
  }

  // Always offer an explicit full-text search action when results exist or query isn't redundant
  if (querySuggestions.length < maxQueries && scoredTools.length > 0) {
    querySuggestions.push({
      kind: "query",
      id: `q:search:${q}`,
      query: trimmed,
      label: trimmed,
      subtitle: `Search ${scoredTools.length} matching ${scoredTools.length === 1 ? "tool" : "tools"}`,
    });
  }

  // Put top tools first when the user clearly typed a tool name prefix; otherwise lead with keyword/category completions
  const topToolExactOrPrefix = scoredTools[0] && scoredTools[0].score >= 145;
  return topToolExactOrPrefix
    ? [...matchedTools, ...matchedCats, ...querySuggestions]
    : [...querySuggestions, ...matchedCats, ...matchedTools];
}
