import { pool, buildSafe } from "@/lib/db";
import NavClient from "@/components/NavClient";
import { getPublicPosts } from "@/lib/blogPosts";
import { getBlogCategories } from "@/lib/blogCategories";
import { getPublicSiteChrome } from "@/lib/siteChrome";
import { getSiteIdentity, resolveSiteName } from "@/lib/siteIdentity";
import { getPublishedPage } from "@/lib/sitePages";
import { isRetiredPublicPath } from "@/lib/retiredFeatures";
import { SERVER_DIRECTORY_PUBLIC_DISCOVERY } from "@/lib/serverDirectoryVisibility";
import type { HeaderItem } from "@/lib/siteChromeShape";

const SERVERS_DROPDOWN: HeaderItem = {
  type: "dropdown",
  label: "Servers",
  columns: [
    {
      title: "Find Servers",
      links: [
        {
          label: "VPS & GPU Server Finder",
          href: "/servers",
          description: "Compare cloud servers by workload, specs, and cost",
        },
        {
          label: "Compare VPS Plans",
          href: "/servers/vps",
          description: "Filter plans by CPU, RAM, storage, and pricing",
        },
        {
          label: "Compare GPU Rentals",
          href: "/servers/gpu",
          description: "Compare GPU models, VRAM, and hourly rates",
        },
      ],
    },
    {
      title: "Providers & Guides",
      links: [
        {
          label: "All Hosting Providers",
          href: "/servers/providers",
          description: "Browse verified VPS and GPU cloud hosts",
        },
        {
          label: "Self-Host AI on a VPS",
          href: "/guides/host-uncensored-ai-on-vps",
          description: "Setup tutorials and commands for open AI models",
        },
        {
          label: "Comparison Methodology",
          href: "/servers/methodology",
          description: "Pricing assumptions and benchmark verification",
        },
      ],
    },
  ],
};

function hasHrefPrefix(items: HeaderItem[], prefix: string): boolean {
  for (const item of items) {
    if (item.type === "link" && (item.href === prefix || item.href.startsWith(`${prefix}/`))) {
      return true;
    }
    if (item.type === "dropdown") {
      for (const col of item.columns) {
        if (col.links.some((l) => l.href === prefix || l.href.startsWith(`${prefix}/`))) {
          return true;
        }
      }
    }
  }
  return false;
}

function activeHeaderItems(items: HeaderItem[]): HeaderItem[] {
  const active: HeaderItem[] = [];
  for (const item of items) {
    if (item.type === "link") {
      if (!isRetiredPublicPath(item.href)) active.push(item);
      continue;
    }
    if (item.type !== "dropdown") {
      active.push(item);
      continue;
    }
    const columns = item.columns
      .map((column) => {
        const filteredLinks = column.links.filter((link) => !isRetiredPublicPath(link.href));
        // Add "Submit your tool" beside "Tools directory" if not already present.
        if (
          filteredLinks.some((l) => l.href === "/tools") &&
          !filteredLinks.some((l) => l.href === "/tools/submit")
        ) {
          const toolsIdx = filteredLinks.findIndex((l) => l.href === "/tools");
          filteredLinks.splice(toolsIdx + 1, 0, {
            label: "Submit your tool",
            href: "/tools/submit",
            description: "Get listed free or via express review — no account needed",
          });
        }
        return { ...column, links: filteredLinks };
      })
      .filter((column) => column.links.length > 0);
    if (columns.length) active.push({ ...item, columns });
  }

  // Ensure the live Hosting & Servers directory appears in navigation cleanly.
  if (SERVER_DIRECTORY_PUBLIC_DISCOVERY && !hasHrefPrefix(active, "/servers")) {
    const insertAt = active.length > 0 ? 1 : 0;
    active.splice(insertAt, 0, SERVERS_DROPDOWN);
  }

  return active;
}

/** The 3 categories behind the most recently published posts, in that
 * order (postsIndex is already newest-first) -- not the 3 newest post
 * titles themselves, which run long and wrap badly in the nav column. */
async function latestBlogCategories() {
  const postsIndex = await getPublicPosts();
  const nameBySlug = new Map((await getBlogCategories()).map((c) => [c.slug, c.name]));
  const seen = new Set<string>();
  const result: { slug: string; title: string }[] = [];
  for (const post of postsIndex) {
    if (seen.has(post.category) || !nameBySlug.has(post.category)) continue;
    seen.add(post.category);
    result.push({ slug: post.category, title: nameBySlug.get(post.category)! });
    if (result.length >= 3) break;
  }
  return result;
}

// Nav renders on every page via the root layout, so any unguarded query
// here fails every single page's build, not just one route -- see the
// buildSafe note in src/lib/db.ts.
export default async function Nav() {
  const coursesPage = await getPublishedPage("/courses");
  const showCourses = Boolean(coursesPage);
  const [courses, categories, chrome, identity] = await Promise.all([
    showCourses
      ? buildSafe(async () => (await pool.query("SELECT slug, title FROM courses WHERE published = true ORDER BY created_at DESC LIMIT 3")).rows, [])
      : Promise.resolve([]),
    buildSafe(() => latestBlogCategories(), []),
    getPublicSiteChrome(),
    getSiteIdentity(),
  ]);

  return (
    <NavClient
      courses={courses}
      categories={categories}
      items={activeHeaderItems(chrome.header.items)}
      ctaLabel={chrome.header.ctaLabel}
      ctaHref={chrome.header.ctaHref}
      siteName={resolveSiteName(identity)}
      logoUrl={identity.logoUrl}
      showCourses={showCourses}
    />
  );
}
