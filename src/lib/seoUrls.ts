import { getPublicPosts } from "@/lib/blogPosts";
import { SITE_URL as BASE_URL } from "@/lib/liveSiteUrl";

import { pool } from "./db";

// Public, indexable pages only. Keep in sync with anything that isn't
// behind auth and doesn't carry a noindex tag (see src/app/console/layout.tsx
// for the one page that's deliberately excluded).
export async function getAllPublicUrls(): Promise<string[]> {
  const staticPaths = [
    "/",
    "/courses",
    "/reviews",
    "/blog",
    "/about",
    "/contact",
  ];
  const postPaths = (await getPublicPosts()).map((p) => `/blog/${p.slug}`);
  
  const courses = await pool.query("SELECT slug FROM courses WHERE published = true");
  const coursePaths = courses.rows.map((c) => `/courses/${c.slug}`);

  return [...staticPaths, ...postPaths, ...coursePaths].map((p) => BASE_URL + p);
}
