import type { MetadataRoute } from "next";
import { getPublicPosts } from "@/lib/blogPosts";
import { getBlogCategories } from "@/lib/blogCategories";
import { getCuratedReviewers } from "@/lib/curatedReviews";
import { listDiscoverableAuthors } from "@/lib/blogAuthors";
import { pool } from "@/lib/db";
import { PUBLIC_SITE_PAGES } from "@/lib/publicSitePages";
import { isServerDirectoryPreview, SERVER_DIRECTORY_PUBLIC_DISCOVERY } from "@/lib/serverDirectoryVisibility";
import { compareSlug } from "@/lib/servers/comparison";
import { listPublishedPageEntries } from "@/lib/sitePages";
import { BUILT_IN_PATHS } from "@/lib/defaultPages";
import { SITE_URL as BASE_URL } from "@/lib/liveSiteUrl";
import { buildSafe } from "@/lib/db";
import { getCrawlSettings } from "@/lib/siteCrawlSettings";
import { getPublishedPage } from "@/lib/sitePages";
import { isRetiredPublicPath } from "@/lib/retiredFeatures";

/** Built-in routes with their own page-builder row -- excluded from the
 * sitemap (the hub and everything under it) whenever the owner has taken
 * that page offline. */
const MANAGED_PAGE_PREFIXES = ["/courses", "/reviews", "/tools", "/newsletter"];

async function safePart<T>(name: string, read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    console.error(`Sitemap section ${name} failed:`, error);
    return fallback;
  }
}

async function safeRows<T extends Record<string, unknown>>(name: string, sql: string): Promise<T[]> {
  return safePart(name, async () => (await pool.query<T>(sql)).rows, []);
}

export const revalidate = 300; // Retry incomplete sections within five minutes.

// See the build-phase note on buildSafe (src/lib/db.ts): a fresh
// self-host install's database may not be migrated yet when this runs
// during `next build`, and it's better to ship an empty sitemap that
// fills in on the next revalidation than to fail the whole production
// build over it.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSafe(buildSitemap, []);
}

async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const managedPaths = new Set([...BUILT_IN_PATHS, "/"]);
  const managedPages = new Map(await Promise.all([...managedPaths].map(async (path) => [
    path, await safePart(`publish state ${path}`, () => getPublishedPage(path), null),
  ] as const)));
  const offlinePrefixes = MANAGED_PAGE_PREFIXES.filter((path) => !managedPages.get(path));
  const staticRoutes: MetadataRoute.Sitemap = PUBLIC_SITE_PAGES
    .filter((p) => !p.noindex)
    .map(({ url, changeFrequency, priority }) => ({
      url: `${BASE_URL}${url}`,
      changeFrequency,
      priority,
    }));

  // Built-in routes are already listed above; only add builder pages.
  const builderRoutes: MetadataRoute.Sitemap = (await safePart("builder pages", listPublishedPageEntries, []))
    .filter((p) => !BUILT_IN_PATHS.has(p.path))
    .map((p) => ({
      url: `${BASE_URL}${p.path}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: p.path === "/" ? "weekly" : "monthly",
      priority: p.path === "/" ? 1 : 0.6,
    }));

  const courses = await safeRows<{ slug: string }>("courses", "SELECT slug FROM courses WHERE published = true");
  const courseRoutes: MetadataRoute.Sitemap = courses.map((c) => ({
    url: `${BASE_URL}/courses/${c.slug}`,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // Drafts stay out until they are published from /console/blog.
  const postRoutes: MetadataRoute.Sitemap = (await safePart("blog posts", getPublicPosts, [])).map((p) => ({
    url: `${BASE_URL}/blog/${p.slug}`,
    lastModified: new Date(p.published_at),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = (await safePart("blog categories", getBlogCategories, [])).map((c) => ({
    url: `${BASE_URL}/blog/category/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  const reviewerRoutes: MetadataRoute.Sitemap = (await safePart("reviews", getCuratedReviewers, [])).map((r) => ({
    url: `${BASE_URL}/reviews/${r.slug}`,
    changeFrequency: "yearly",
    priority: 0.4,
  }));

  const authorRoutes: MetadataRoute.Sitemap = (await safePart("authors", listDiscoverableAuthors, [])).map((a) => ({
    url: `${BASE_URL}/author/${a.slug}`,
    changeFrequency: "monthly",
    priority: 0.4,
  }));

  const directoryCategories = await safeRows<{ slug: string }>("tool categories",
    "SELECT c.slug FROM directory_categories c WHERE EXISTS (SELECT 1 FROM directory_tools t WHERE t.category_id = c.id AND t.status = 'published')"
  );
  const toolCategoryRoutes: MetadataRoute.Sitemap = directoryCategories.map((c) => ({
    url: `${BASE_URL}/tools/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const tools = await safeRows<{ slug: string; category_slug: string; updated_at: string; featured?: boolean }>("tools",
    "SELECT t.slug, c.slug AS category_slug, t.updated_at, t.featured FROM directory_tools t JOIN directory_categories c ON c.id = t.category_id WHERE t.status = 'published' ORDER BY t.featured DESC, t.name ASC"
  );
  const toolRoutes: MetadataRoute.Sitemap = tools.map((t) => ({
    url: `${BASE_URL}/tools/${t.category_slug}/${t.slug}`,
    lastModified: new Date(t.updated_at),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // Head-to-head tool comparison pages for every pair within each category
  // (capped at top 15 per category so sitemap stays compact if a category grows).
  const toolsByCategory = new Map<string, typeof tools>();
  for (const t of tools) {
    const list = toolsByCategory.get(t.category_slug) || [];
    if (list.length < 15) {
      list.push(t);
      toolsByCategory.set(t.category_slug, list);
    }
  }
  const toolCompareRoutes: MetadataRoute.Sitemap = [...toolsByCategory.entries()].flatMap(([catSlug, list]) => {
    if (list.length < 2) return [];
    const pairs: MetadataRoute.Sitemap = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const pair = [list[i].slug, list[j].slug].sort();
        pairs.push({
          url: `${BASE_URL}/tools/${catSlug}/compare?tools=${pair.map(encodeURIComponent).join(",")}`,
          changeFrequency: "weekly",
          priority: 0.5,
        });
      }
    }
    return pairs;
  });

  // /book/[slug] is the one meetings page meant to be found by search --
  // /book/manage/* (self-service reschedule/cancel) is intentionally
  // excluded here and disallowed in robots.ts, since it's only ever reached
  // via a private, per-booking confirmation-email link.
  const meetingTypes = await safeRows<{ slug: string; updated_at: string }>("meeting types", "SELECT slug, updated_at FROM meeting_types WHERE active = true");
  const meetingTypeRoutes: MetadataRoute.Sitemap = meetingTypes.map((m) => ({
    url: `${BASE_URL}/book/${m.slug}`,
    lastModified: new Date(m.updated_at),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // The Prompt & Skill Library, and the /resources hub above it, were
  // retired along with /services and /products -- see isRetiredPublicPath.
  // Their routes, components and console area are deleted, so there is
  // nothing left to list here.

  // Owner's own additions from /console/site-actions, for pages outside
  // every generator above. To remove something a generator already
  // includes, use that page's own "noindex" setting instead.
  const sitemapExtraUrls = await safePart("crawl settings", async () => (await getCrawlSettings()).sitemapExtraUrls, []);
  const extraRoutes: MetadataRoute.Sitemap = sitemapExtraUrls.map((path) => ({
    url: `${BASE_URL}${path}`,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const serverPlans = SERVER_DIRECTORY_PUBLIC_DISCOVERY ? await safeRows<{ slug: string; provider_slug: string; category: string }>("server plans",
    `SELECT p.slug, v.slug AS provider_slug, p.category FROM server_plans p
     JOIN server_providers v ON v.id = p.provider_id
     WHERE p.status = 'published' AND v.status = 'published' AND v.affiliate_approved = true AND v.affiliate_url IS NOT NULL`
  ) : [];
  const serverProviders = SERVER_DIRECTORY_PUBLIC_DISCOVERY ? await safeRows<{ slug: string }>("server providers",
    "SELECT slug FROM server_providers WHERE status = 'published' AND affiliate_approved = true AND affiliate_url IS NOT NULL"
  ) : [];
  const serverRoutes: MetadataRoute.Sitemap = [
    ...serverPlans.map((p) => ({ url: `${BASE_URL}/servers/plans/${p.provider_slug}/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...serverProviders.map((p) => ({ url: `${BASE_URL}/servers/providers/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    // Head-to-head comparison pages for every pair of plans in the same category,
    // so "X vs Y" searches can land straight on the comparison.
    ...serverPlans.flatMap((a, i) => serverPlans.slice(i + 1).filter((b) => b.category === a.category).map((b) => ({
      url: `${BASE_URL}/servers/compare/${compareSlug([{ path: `/servers/plans/${a.provider_slug}/${a.slug}` }, { path: `/servers/plans/${b.provider_slug}/${b.slug}` }])}`,
      changeFrequency: "weekly" as const, priority: 0.4,
    }))),
  ];

  const allRoutes: MetadataRoute.Sitemap = [
    ...serverRoutes,
    ...builderRoutes,
    ...staticRoutes,
    ...courseRoutes,
    ...postRoutes,
    ...categoryRoutes,
    ...reviewerRoutes,
    ...authorRoutes,
    ...toolCategoryRoutes,
    ...toolRoutes,
    ...toolCompareRoutes,
    ...meetingTypeRoutes,
    ...extraRoutes,
  ];

  // Single filter point for every route above, rather than gating each
  // query individually: a managed page taken offline from Console -> Pages
  // drops out of the sitemap here, no matter which list above it came from.
  const activeRoutes = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const route of allRoutes) {
    const path = route.url.slice(BASE_URL.length) || "/";
    if (isServerDirectoryPreview(path) || isRetiredPublicPath(path) || managedPages.get(path)?.noindex
      || offlinePrefixes.some((p) => path === p || path.startsWith(`${p}/`))) continue;
    const url = new URL(route.url).href;
    if (!activeRoutes.has(url)) activeRoutes.set(url, { ...route, url });
  }
  return [...activeRoutes.values()];
}
