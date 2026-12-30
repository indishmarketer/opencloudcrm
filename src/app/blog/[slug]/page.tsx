import type { Metadata } from "next";
import { dynamicOgCardUrl } from "@/lib/ogImage";
import { notFound } from "next/navigation";
import { resolveImage } from "@/lib/images";
import { getPublicPost, getPublicPosts, getPostBySlug } from "@/lib/blogPosts";
import { buildSafe } from "@/lib/db";
import BlogPostArticle, { type FullPost } from "@/components/BlogPostArticle";
import { SITE_NAME, OG_LOCALE } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { seoTitle } from "@/lib/seoTitle";

function toFullPost(row: NonNullable<Awaited<ReturnType<typeof getPostBySlug>>>): FullPost {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    html: row.html,
    feature_image: row.feature_image,
    feature_image_alt: row.feature_image_alt,
    status: row.status,
    published_at: row.published_at || row.updated_at,
    updated_at: row.updated_at,
    custom_excerpt: row.excerpt,
    meta_title: row.meta_title,
    meta_description: row.meta_description,
    og_image: row.og_image,
    sources: row.sources,
    sources_reviewed_at: row.sources_reviewed_at,
  };
}

// Drafts are left out here; once published from the console they render
// on demand. A fresh self-host install's database may not be migrated yet
// when this runs during `next build` (see Dockerfile) -- buildSafe falls
// back to an empty list there so the build still succeeds, and every post
// just renders on first visit instead of being pre-built, same as
// dynamicParams already allows.
export async function generateStaticParams() {
  return buildSafe(async () => (await getPublicPosts()).map((p) => ({ slug: p.slug })), []);
}

// Content now lives in Postgres (not just RelatedTools' directory_tools
// query), so this also picks up a post edited after the last build.
export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const row = await getPostBySlug(slug);
  const indexEntry = await getPublicPost(slug);
  if (!row || !indexEntry) return {};
  const post = toFullPost(row);
  const ogImageUrl = resolveImage(post.og_image || post.feature_image);
  const title = post.meta_title || post.title;
  const description = post.meta_description || post.custom_excerpt || indexEntry.excerpt || `Read ${post.title} on ${SITE_NAME}.`; const images = ogImageUrl ? [{ url: ogImageUrl, width: 1200, height: 650, alt: post.feature_image_alt || title }] : [{ url: dynamicOgCardUrl({ title, description, eyebrow: "Blog", badge: indexEntry.category || undefined }), width: 1200, height: 630, alt: title }];
  return {
    title: seoTitle(title),
    description,
    alternates: { canonical: "/blog/" + post.slug },
    openGraph: {
      title,
      description,
      url: SITE_URL + "/blog/" + post.slug,
      siteName: SITE_NAME,
      locale: OG_LOCALE, images,
      /* */
      /* */
      /* */
      type: "article",
      publishedTime: indexEntry.published_at,
      modifiedTime: post.sources_reviewed_at || undefined,
    }, twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function BlogPost({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const row = await getPostBySlug(slug);
  // An unpublished draft 404s here; it is only reachable through its
  // preview link (/blog/preview/<slug>).
  const indexEntry = await getPublicPost(slug);
  if (!row || !indexEntry) notFound();

  return <BlogPostArticle post={toFullPost(row)} indexEntry={indexEntry} />;
}
