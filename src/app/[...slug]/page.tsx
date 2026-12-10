import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPostBySlug } from "@/lib/blogPosts";
import { getPublishedPage } from "@/lib/sitePages";
import { BUILT_IN_PATHS } from "@/lib/defaultPages";
import { normalizePagePath } from "@/lib/sitePagesShape";
import SitePageView, { sitePageMetadata } from "@/components/pageBlocks/SitePageView";

/** Every custom page made in Console -> Pages (/about, /pricing,
 * /services/web-design...). Real app routes always win over this catch-all,
 * so it only ever sees addresses nothing else claimed. */
export const revalidate = 300;

function pathFrom(slug: string[]): string | null {
  const raw = `/${slug.join("/")}`;
  const path = normalizePagePath(raw);
  // Only exact, already-canonical addresses: /About or /about/ variants 404
  // rather than rendering duplicate URLs of the same page.
  if (path !== raw || BUILT_IN_PATHS.has(path)) return null;
  return path;
}

/** Old course sales links point to the current course page. */
function movedSalesPagePath(slug: string[]): string | null {
  return slug.length === 3 && slug[0] === "courses" && slug[2] === "sales"
    ? `/courses/${slug[1]}`
    : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const path = pathFrom((await params).slug);
  const page = path ? await getPublishedPage(path) : null;
  return page ? sitePageMetadata(page, path!) : {};
}

export default async function CustomPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const slug = (await params).slug;
  const moved = movedSalesPagePath(slug);
  if (moved) permanentRedirect(moved);
  const path = pathFrom(slug);
  const page = path ? await getPublishedPage(path) : null;
  if (page) return <SitePageView page={page} />;

  // The old blog published at the root. Preserve exact matches for posts
  // that still exist, while allowing custom pages to claim a path first.
  if (path && slug.length === 1) {
    const post = await getPostBySlug(path.slice(1));
    if (post?.status === "published") permanentRedirect(`/blog/${post.slug}`);
  }
  notFound();
}
