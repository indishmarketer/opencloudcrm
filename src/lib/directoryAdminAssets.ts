import { deleteFromR2, isOwnedR2Url, rehostImageFromUrl } from "@/lib/r2Upload";

export async function releaseDirectoryAssets(urls: string[]): Promise<void> {
  await Promise.all(urls.map((url) => deleteFromR2(url).catch(() => {})));
}

/** Deletes all R2-hosted logos and screenshots belonging to a directory tool.
 * In strict mode, errors propagate so DB deletion can abort cleanly rather
 * than leaving stale files orphaned in Cloudflare R2. */
export async function deleteToolR2Assets(
  urls: (string | null | undefined)[],
  strict = false,
): Promise<number> {
  const owned = [...new Set(urls.filter((url): url is string => typeof url === "string" && isOwnedR2Url(url)))];
  if (owned.length === 0) return 0;
  if (strict) {
    await Promise.all(owned.map((url) => deleteFromR2(url, { strict: true })));
  } else {
    await Promise.allSettled(owned.map((url) => deleteFromR2(url)));
  }
  return owned.length;
}

/** Import all images before writing the listing. Preserve any currently hosted
 * images, and clean up only newly imported copies on a failed request. */
export async function prepareDirectoryAssets(body: Record<string, unknown>) {
  const uploaded: string[] = [];
  const importImage = async (input: string, folder: string) => {
    if (isOwnedR2Url(input)) return input;
    const url = await rehostImageFromUrl(input, folder);
    if (!url) throw new Error("Could not import a listing image. Check that each URL points to a public image.");
    uploaded.push(url);
    return url;
  };

  try {
    const logo = body.logo_url;
    if (logo !== undefined && (typeof logo !== "string" || logo.length > 4000)) throw new Error("Invalid logo URL.");
    const sources = body.screenshots;
    if (sources !== undefined && (!Array.isArray(sources) || sources.length > 12
      || sources.some((url) => typeof url !== "string" || !url || url.length > 4000))) {
      throw new Error("Provide up to 12 screenshot URLs.");
    }
    const logoUrl = typeof logo === "string" && logo ? await importImage(logo, "directory/logos") : logo;
    const screenshots: string[] | undefined = Array.isArray(sources) ? [] : undefined;
    const alts = body.screenshot_alts && typeof body.screenshot_alts === "object"
      ? { ...body.screenshot_alts } as Record<string, unknown>
      : {};
    for (const source of Array.isArray(sources) ? sources as string[] : []) {
      const url = await importImage(source, "directory/screenshots");
      if (screenshots && !screenshots.includes(url)) screenshots.push(url);
      if (Object.hasOwn(alts, source)) alts[url] = alts[source];
    }
    return { logoUrl, screenshots, screenshotAlts: body.screenshot_alts === undefined ? undefined : alts, uploaded };
  } catch (error) {
    await releaseDirectoryAssets(uploaded);
    throw error;
  }
}
