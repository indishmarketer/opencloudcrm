import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getSiteIdentity } from "@/lib/siteIdentity";
import { SITE_URL } from "@/lib/liveSiteUrl";

// Copied into the Docker image's runner stage via `COPY public ./public`
// (Dockerfile) -- src/app/ itself isn't, so this can't live there.
const DEFAULT_ICON_PATH = path.join(process.cwd(), "public", "default-favicon.png");

/** The console-configured favicon (or the default), shrunk to the size the
 * browser actually draws. The uploaded file is often a large source image
 * -- a 460px, 140KB PNG once showed up as the single heaviest download on
 * the homepage, all to paint a 16-32px tab icon -- so it is resized here
 * instead of redirecting the browser to the original. Falls back to the
 * old redirect if the image can't be fetched or decoded. */
export async function siteIconResponse(px: number): Promise<Response> {
  const identity = await getSiteIdentity();
  const target = identity.faviconUrl
    ? identity.faviconUrl.startsWith("/")
      ? `${SITE_URL}${identity.faviconUrl}`
      : identity.faviconUrl
    : null;

  try {
    const source = target
      ? Buffer.from(await (await fetch(target, { signal: AbortSignal.timeout(5000) })).arrayBuffer())
      : await readFile(DEFAULT_ICON_PATH);
    const png = await sharp(source)
      .resize(px, px, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9, palette: true })
      .toBuffer();
    return new Response(new Uint8Array(png), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    });
  } catch {
    if (target) return Response.redirect(target, 307);
    const bytes = await readFile(DEFAULT_ICON_PATH);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/png" } });
  }
}
