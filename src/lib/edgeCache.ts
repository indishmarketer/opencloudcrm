import { revalidatePath } from "next/cache";

/** Cloudflare edge cache, kept in step with Next.js's own cache.
 *
 * Public pages that send `s-maxage` (the homepage, blog posts) are cached at
 * Cloudflare's edge by a cache rule, so a publish that only cleared Next's
 * cache would still show the old page to visitors until the edge copy
 * expired. Everything that changes public content calls revalidateSite(),
 * which clears both.
 *
 * Uses CLOUDFLARE_ZONE_ID with CLOUDFLARE_ZONE_TOKEN (the same zone token the
 * SEO tools purge with, see seoActions.ts); CLOUDFLARE_PURGE_TOKEN overrides
 * it if a separate purge-only token is preferred. Without them this is a
 * no-op, so local runs and installs not behind Cloudflare behave as before. */

const ZONE_ID = process.env.CLOUDFLARE_ZONE_ID;
const PURGE_TOKEN = process.env.CLOUDFLARE_PURGE_TOKEN || process.env.CLOUDFLARE_ZONE_TOKEN;

let pending: ReturnType<typeof setTimeout> | null = null;

async function purgeEverything(): Promise<void> {
  if (!ZONE_ID || !PURGE_TOKEN) return;
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/purge_cache`, {
      method: "POST",
      headers: { Authorization: `Bearer ${PURGE_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ purge_everything: true }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("edge cache: purge failed", res.status, await res.text().catch(() => ""));
  } catch (error) {
    console.error("edge cache: purge failed", error);
  }
}

/** Clears the whole Cloudflare cache after `delayMs`. Calls made while one
 * is already scheduled fold into it, so a burst of saves (an editor saving
 * several blocks, an MCP tool updating many records) costs one purge. */
export function purgeEdgeCache(delayMs = 1500): void {
  if (!ZONE_ID || !PURGE_TOKEN || pending) return;
  pending = setTimeout(() => {
    pending = null;
    void purgeEverything();
  }, delayMs);
  pending.unref?.();
}

/** Site-wide content change: Next's whole-layout revalidate plus the edge
 * purge. Safe to call outside a request (it then only purges). */
export function revalidateSite(): void {
  try {
    revalidatePath("/", "layout");
  } catch {
    // Outside a request (e.g. a script): nothing in Next's cache to clear.
  }
  purgeEdgeCache();
}

/** After a deploy, edge copies of pages still reference the previous
 * build's JavaScript chunks, which the new container no longer serves.
 * The new container passes its first health check while the old one is
 * still taking traffic, so purge twice: once after the switch-over and once
 * more to catch anything the old container served into the cache meanwhile. */
export function purgeEdgeCacheAfterDeploy(): void {
  if (!ZONE_ID || !PURGE_TOKEN) return;
  for (const delay of [30_000, 90_000]) {
    const t = setTimeout(() => void purgeEverything(), delay);
    t.unref?.();
  }
}
