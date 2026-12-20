import { z } from "zod";
import { publicUrlSchema } from "@/lib/servers/schemas";
import { CatalogError } from "@/lib/servers/catalog";
import { fetchSafeRemoteImage } from "@/lib/safeRemoteImage";
import { findToolLogo } from "@/lib/logoFetch";
import { uploadMediaLibraryImage } from "@/lib/r2Upload";
import { MAX_IMAGE_SIZE } from "@/lib/imagePolicy";

export const serverLogoRequestSchema = z.object({
  reference_url: publicUrlSchema.pipe(z.string()),
  name: z.string().trim().max(200).default("Provider"),
}).strict();

const services = { fetchImage: fetchSafeRemoteImage, discover: findToolLogo, upload: uploadMediaLibraryImage };

export async function uploadServerLogo(file: File, name: string, upload = services.upload) {
  if (!file.size || file.size > MAX_IMAGE_SIZE) throw new CatalogError("Choose an image under 5 MB.");
  const result = await upload(file, "servers/logos", { alt: `${name || "Provider"} logo`, title: `${name || "Provider"} logo` });
  if ("error" in result) throw new CatalogError(result.error);
  return result;
}

/** Import bytes to our media library; the remote URL is never the saved logo. */
export async function fetchServerLogo(input: z.input<typeof serverLogoRequestSchema>, dependencies = services) {
  const { reference_url, name } = serverLogoRequestSchema.parse(input);
  let image: { bytes: Buffer; contentType: string } | null = null;
  try { image = await dependencies.fetchImage(reference_url); } catch {
    if (/\.(?:png|jpe?g|webp|gif|svg|ico)$/i.test(new URL(reference_url).pathname)) {
      throw new CatalogError("Could not load that image. Use a public PNG, JPG, WEBP or GIF under 5 MB, or use the provider’s website URL.");
    }
    // A website is usually HTML; discover its icon instead.
  }
  if (!image) {
    const bytes = await dependencies.discover(reference_url);
    if (bytes) image = { bytes, contentType: "image/png" };
  }
  if (!image) throw new CatalogError("No logo found at that reference URL. Try a direct image URL, upload a file, or choose from the media library.", 404);
  return uploadServerLogo(new File([new Uint8Array(image.bytes)], "provider-logo", { type: image.contentType }), name, dependencies.upload);
}
