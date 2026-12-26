import { getSiteIdentity } from "@/lib/siteIdentity";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { getAssetsBinding, isCloudflareRuntime, loadOptionalModule } from "@/lib/runtime";

// A real image file (icon.png) can't branch on the console-configured
// favicon, and Next.js always places a static icon/favicon file ahead of
// anything generateMetadata() returns -- see resolve-metadata.js's
// leafSegmentStaticIcons.unshift(...), which put the old static file
// first in the <link> list regardless of what layout.tsx's metadata
// object said. A code-generated icon route is the only way to actually
// serve the owner's chosen favicon (Console -> Site identity -> Favicon).
export const size = { width: 512, height: 512 };
export const contentType = "image/png";
// DB-backed, so not static by default; revalidatePath("/", "layout") in
// the site-identity save route invalidates this immediately on save --
// this is only a safety net, matching sitemap.ts's same pattern.
export const revalidate = 300;

export default async function Icon() {
  const identity = await getSiteIdentity();
  if (identity.faviconUrl) {
    const target = identity.faviconUrl.startsWith("/") ? `${SITE_URL}${identity.faviconUrl}` : identity.faviconUrl;
    return Response.redirect(target, 307);
  }

  // On Cloudflare Workers, serve the static asset from the ASSETS binding
  // (or redirect to it) instead of reading the filesystem with node:fs.
  if (isCloudflareRuntime()) {
    const assets = getAssetsBinding();
    if (assets) {
      const res = await assets.fetch(new Request(`${SITE_URL}/default-favicon.png`));
      if (res.ok) {
        return new Response(res.body, { headers: { "Content-Type": "image/png" } });
      }
    }
    return Response.redirect(`${SITE_URL}/default-favicon.png`, 307);
  }

  const fsMod = await loadOptionalModule<typeof import("node:fs/promises")>("node:fs/promises");
  const pathMod = await loadOptionalModule<typeof import("node:path")>("node:path");
  if (fsMod?.readFile && pathMod?.join) {
    const defaultIconPath = pathMod.join(process.cwd(), "public", "default-favicon.png");
    const bytes = await fsMod.readFile(defaultIconPath);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/png" } });
  }

  return Response.redirect(`${SITE_URL}/default-favicon.png`, 307);
}
