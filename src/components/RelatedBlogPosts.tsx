import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { getBlogCategories } from "@/lib/blogCategories";
import { resolveImage } from "@/lib/images";
import { getRelatedPostsForTool } from "@/lib/relatedBlogPosts";
import type { DirectoryTool } from "@/lib/directory";

export default async function RelatedBlogPosts({
  tool,
}: {
  tool: Pick<DirectoryTool, "name" | "website_url" | "category_name">;
}) {
  const posts = await getRelatedPostsForTool(tool);
  const categoryMap = new Map((await getBlogCategories()).map((c) => [c.slug, c.name]));
  if (posts.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-xl font-semibold text-ink">From the Blog</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {posts.map((post) => {
          const img = resolveImage(post.feature_image);
          const categoryName = categoryMap.get(post.category);
          return (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex items-center gap-3.5 rounded-2xl border border-line bg-paper p-3 shadow-xs transition-all hover:border-accent"
            >
              {img ? (
                <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-paper-soft">
                  <SafeImage
                    src={img}
                    alt={post.title}
                    fill
                    sizes="80px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ) : (
                <div aria-hidden="true" className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-accent-soft font-display text-sm font-semibold text-accent">
                  Blog
                </div>
              )}
              <div className="min-w-0 flex-1">
                {categoryName && (
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
                    {categoryName}
                  </p>
                )}
                <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-accent">
                  {post.title}
                </h3>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
