import test from "node:test";
import assert from "node:assert/strict";

const { buildDirectorySuggestions } = await import("../src/lib/directorySearchSuggest.ts");

const SAMPLE_CATEGORIES = [
  { slug: "ai-assistants", name: "AI Assistants", tool_count: 14 },
  { slug: "seo-tools", name: "SEO & Content", tool_count: 9 },
  { slug: "empty-cat", name: "Empty Category", tool_count: 0 },
];

const SAMPLE_TOOLS = [
  {
    slug: "chatgpt",
    name: "ChatGPT",
    tagline: "Conversational AI assistant for writing and code",
    category_slug: "ai-assistants",
    category_name: "AI Assistants",
    subcategory: "AI Chat",
    pricing_type: "freemium",
    logo_url: "https://example.com/chatgpt.png",
    featured: true,
    rating: 4.9,
  },
  {
    slug: "livechat",
    name: "LiveChat",
    tagline: "Customer support messaging platform",
    category_slug: "ai-assistants",
    category_name: "AI Assistants",
    subcategory: "Support",
    pricing_type: "paid",
    logo_url: null,
    featured: false,
    rating: 4.5,
  },
  {
    slug: "ahrefs",
    name: "Ahrefs",
    tagline: "SEO backlink checker and keyword explorer",
    category_slug: "seo-tools",
    category_name: "SEO & Content",
    subcategory: "Keyword Research",
    pricing_type: "paid",
    logo_url: "https://example.com/ahrefs.png",
    featured: true,
    rating: 4.8,
  },
];

test("empty query surfaces featured tools and skips zero-count categories", () => {
  const results = buildDirectorySuggestions("", SAMPLE_TOOLS, SAMPLE_CATEGORIES);
  assert.ok(results.some((r) => r.kind === "tool" && r.slug === "chatgpt"));
  assert.ok(results.some((r) => r.kind === "category" && r.slug === "ai-assistants"));
  assert.equal(
    results.some((r) => r.kind === "category" && r.slug === "empty-cat"),
    false,
  );
});

test("prefix match prioritizes exact prefix tool before middle-substring tool", () => {
  const results = buildDirectorySuggestions("chat", SAMPLE_TOOLS, SAMPLE_CATEGORIES);
  const toolSlugs = results.filter((r) => r.kind === "tool").map((r) => r.slug);
  assert.equal(toolSlugs[0], "chatgpt");
  assert.ok(toolSlugs.includes("livechat"));
});

test("matches categories, subcategories, and newly added tools dynamically", () => {
  const dynamicTools = [
    ...SAMPLE_TOOLS,
    {
      slug: "new-ranker",
      name: "RankBoost AI",
      tagline: "Automated SEO briefs and internal links",
      category_slug: "seo-tools",
      category_name: "SEO & Content",
      subcategory: "SEO Automation",
      pricing_type: "freemium",
      logo_url: null,
      featured: false,
      rating: 4.6,
    },
  ];
  const results = buildDirectorySuggestions("seo", dynamicTools, SAMPLE_CATEGORIES);
  assert.ok(results.some((r) => r.kind === "category" && r.slug === "seo-tools"));
  assert.ok(results.some((r) => r.kind === "query" && r.query === "SEO Automation"));
  assert.ok(results.some((r) => r.kind === "tool" && r.slug === "new-ranker"));
});

test("returns empty array when nothing matches query", () => {
  const results = buildDirectorySuggestions("zzzzunknown", SAMPLE_TOOLS, SAMPLE_CATEGORIES);
  assert.deepEqual(results, []);
});
