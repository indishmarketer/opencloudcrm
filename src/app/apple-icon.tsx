import { getSiteIdentity } from "@/lib/siteIdentity";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { getAssetsBinding, isCloudflareRuntime, loadOptionalModule } from "@/lib/runtime";

// See icon.tsx for why this has to be code-generated rather than a static
// apple-icon.png -- same reasoning, same Console -> Site identity ->
// Favicon field.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function AppleIcon() {
  const identity = await getSiteIdentity();
  if (identity.faviconUrl) {
    const target = identity.faviconUrl.startsWith("/") ? `${SITE_URL}${identity.faviconUrl}` : identity.faviconUrl;
    return Response.redirect(target, 307);
  }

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
