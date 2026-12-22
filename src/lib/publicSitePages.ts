import { SITE_NAME } from "@/config/brand";
import { isServerDirectoryPreview } from "@/lib/serverDirectoryVisibility";

export type SearchResult = {
  type: string;
  title: string;
  desc: string | null;
  url: string;
};

export type PublicSitePage = SearchResult & {
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
  /** Kept out of the sitemap (e.g. the page already sets `noindex` in its
   * own metadata) while still showing up in the site's own search bar,
   * which is unrelated to external SEO indexing. */
  noindex?: boolean;
};

/**
 * The public, indexable app routes that do not come from the database. This
 * is shared by the sitemap and site search so a newly added public route is
 * discoverable in both places from one catalogue entry. Page-builder pages
 * (the homepage, /about, any custom page) are added from the database by
 * listPublishedPageEntries() instead.
 */
export const PUBLIC_SITE_PAGES: PublicSitePage[] = [
  { type: "tool", title: "VPS & GPU Server Finder", desc: "Find and compare server offers by workload, hardware, region, and estimated cost.", url: "/servers", changeFrequency: "daily", priority: 0.8 },
  { type: "tool", title: "Compare VPS Servers", desc: "Filter VPS plans by CPU, RAM, storage, management, and cost.", url: "/servers/vps", changeFrequency: "daily", priority: 0.7 },
  { type: "tool", title: "Compare GPU Rentals", desc: "Compare GPU models, VRAM per GPU, billable hours, and pricing.", url: "/servers/gpu", changeFrequency: "daily", priority: 0.7 },
  { type: "tool", title: "Compare Cloud & Dedicated Servers", desc: "Compare cloud and dedicated server plans by resources and price.", url: "/servers/cloud", changeFrequency: "daily", priority: 0.7 },
  { type: "tool", title: "Compare Your Server Shortlist", desc: "Compare selected server offers using the same usage assumptions.", url: "/servers/compare", changeFrequency: "monthly", priority: 0.5, noindex: true },
  { type: "page", title: "All Hosting Providers", desc: "Browse every verified hosting provider in the directory.", url: "/servers/providers", changeFrequency: "daily", priority: 0.6 },
  { type: "page", title: "How Server Comparisons Work", desc: "Pricing assumptions, partner coverage, verification, and affiliate disclosure.", url: "/servers/methodology", changeFrequency: "monthly", priority: 0.5 },
  { type: "page", title: "How to host uncensored AI on a VPS", desc: "Hostinger and Vultr video tutorials, CPU installation commands for four AI models, and a deployment prompt for your AI agent.", url: "/guides/host-uncensored-ai-on-vps", changeFrequency: "monthly", priority: 0.7 },
  { type: "page", title: "Courses", desc: "Practical courses for marketers and business owners.", url: "/courses", changeFrequency: "monthly", priority: 0.8 },
  { type: "page", title: "Reviews", desc: `Client stories and reviews of ${SITE_NAME}.`, url: "/reviews", changeFrequency: "monthly", priority: 0.7 },
  { type: "page", title: "Blog", desc: "Guides, reviews, and practical marketing insights.", url: "/blog", changeFrequency: "daily", priority: 0.9 },
  { type: "page", title: "Blog categories", desc: "Browse blog posts by topic.", url: "/blog/category", changeFrequency: "weekly", priority: 0.5 },
  { type: "page", title: "Newsletter", desc: "The exact automations and AI agents we build for paying clients, broken down step by step.", url: "/newsletter", changeFrequency: "monthly", priority: 0.7 },
  { type: "page", title: "Contact", desc: "Ask anything about building your own system instead of renting tools, or about a course or payment.", url: "/contact", changeFrequency: "monthly", priority: 0.7 },
  { type: "page", title: "Write for us", desc: "Apply to contribute a guest post.", url: "/apply-to-write", changeFrequency: "yearly", priority: 0.3 },
  { type: "page", title: "Terms and Conditions", desc: `The terms that govern use of ${SITE_NAME}.`, url: "/terms", changeFrequency: "yearly", priority: 0.2 },
  { type: "page", title: "Privacy Policy", desc: `How ${SITE_NAME} collects, uses, and protects information.`, url: "/privacy-policy", changeFrequency: "yearly", priority: 0.2 },
  { type: "page", title: "Cancellation & Refund Policy", desc: "How cancellations and refunds work for courses and digital products.", url: "/refund-policy", changeFrequency: "yearly", priority: 0.2 },
  { type: "tool", title: "Tools directory", desc: "Browse and compare tools for indie marketers.", url: "/tools", changeFrequency: "daily", priority: 0.8 },
  // Only the landing page belongs here -- individual prompts/skills/guides
  // are dynamic DB content, registered directly in sitemap.ts (like blog
  // posts) rather than duplicated into this static list.
  { type: "page", title: "Submit Your Tool", desc: "Submit a tool to the directory.", url: "/tools/submit", changeFrequency: "monthly", priority: 0.3 },
];

function tokensFor(query: string) {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

function singular(value: string) {
  return value.endsWith("s") ? value.slice(0, -1) : value;
}

function scoreResult(result: SearchResult, query: string) {
  const normalized = query.trim().toLowerCase();
  const title = result.title.toLowerCase();
  const description = (result.desc || "").toLowerCase();
  const url = result.url.toLowerCase();
  const searchable = `${title} ${description} ${url}`;
  const tokens = tokensFor(query);

  if (!tokens.length || !tokens.every((token) => searchable.includes(token))) return -1;
  if (title === normalized || singular(title) === singular(normalized)) return 1000;
  if (title.startsWith(normalized)) return 850;
  if (title.includes(normalized)) return 700;
  if (description.includes(normalized)) return 500;
  return tokens.reduce((score, token) => score + (title.includes(token) ? 90 : description.includes(token) ? 45 : 15), 0);
}

/** Ranks and de-duplicates every public search source without modifying text. */
export function rankSearchResults(results: SearchResult[], query: string, limit = 24): SearchResult[] {
  const seen = new Set<string>();
  return results
    .filter((result) => !isServerDirectoryPreview(result.url))
    .map((result) => ({ result, score: scoreResult(result, query) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score || a.result.title.localeCompare(b.result.title))
    .filter(({ result }) => {
      if (seen.has(result.url)) return false;
      seen.add(result.url);
      return true;
    })
    .slice(0, limit)
    .map(({ result }) => result);
}

export function searchPublicSitePages(query: string) {
  return rankSearchResults(PUBLIC_SITE_PAGES, query);
}
