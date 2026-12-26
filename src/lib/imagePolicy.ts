import { isCloudflareRuntime, loadOptionalModule } from "@/lib/runtime";

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

/** Pure-JS magic-byte check for PNG, JPEG, GIF, and WebP so image validation
 * works identically on Node/Docker and Cloudflare Workers without requiring
 * native `sharp` binaries. */
export function detectImageMimeType(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

/** Confirms the bytes actually match the claimed image MIME type via magic
 * bytes (works everywhere, including Cloudflare Workers). When `sharp` is
 * available on Node/Docker, it also confirms the image header decodes cleanly. */
export async function verifyImageBytes(bytes: Buffer, claimedMimeType: string): Promise<boolean> {
  if (!ALLOWED_IMAGE_TYPES[claimedMimeType]) return false;
  if (detectImageMimeType(bytes) !== claimedMimeType) return false;

  const sharpMod = await loadSharp();
  if (!sharpMod) return true;

  try {
    const { format } = await sharpMod(bytes).metadata();
    const expectedFormat = claimedMimeType === "image/jpeg" ? "jpeg" : ALLOWED_IMAGE_TYPES[claimedMimeType];
    return format === expectedFormat;
  } catch {
    return false;
  }
}

type SharpPipeline = {
  metadata(): Promise<{ format?: string }>;
  rotate(): SharpPipeline;
  flatten(opts: { background: string }): SharpPipeline;
  resize(widthOrOpts: number | Record<string, unknown>, height?: number, opts?: Record<string, unknown>): SharpPipeline;
  webp(opts?: { quality?: number }): SharpPipeline;
  png(opts?: { compressionLevel?: number }): SharpPipeline;
  toBuffer(): Promise<Buffer>;
};

export type SharpFn = (input: Buffer, options?: { density?: number }) => SharpPipeline;

export async function loadSharp(): Promise<SharpFn | null> {
  if (isCloudflareRuntime()) return null;
  const mod = await loadOptionalModule<{ default?: SharpFn }>("sharp");
  const fn = mod?.default ?? (mod as unknown as SharpFn | null);
  return typeof fn === "function" ? fn : null;
}

export const MAX_SVG_SOURCE_LENGTH = 400_000;

/** An SVG an API/MCP client wrote by hand, on its way to being
 * rasterized. This is the one image path a hosted chat client can drive
 * end to end on its own: SVG is text, so a few KB of markup is well
 * within what a model can emit, where the same picture as base64 pixels
 * is not. The bytes stored are always the raster output, never the SVG,
 * so none of this is ever served to a browser as a document.
 *
 * Rejected rather than stripped, because every one of these means the
 * markup is trying to reach outside itself and the author should know:
 *
 * - External references (href/src to anything but a data: URI or an
 *   in-document #fragment). librsvg resolves those while rendering, on
 *   this server, which would turn "draw me a picture" into a fetch of
 *   any URL the caller chose -- cloud metadata endpoints included.
 * - <script> and <foreignObject>, which carry script and arbitrary HTML.
 * - Entity declarations, the XXE vector for file reads. */
export function rejectUnsafeSvg(source: string): string | null {
  if (source.length > MAX_SVG_SOURCE_LENGTH) {
    return `The SVG is ${source.length.toLocaleString()} characters, over the ${MAX_SVG_SOURCE_LENGTH.toLocaleString()} limit.`;
  }
  if (!/<svg[\s>]/i.test(source)) return "That does not look like SVG markup: no <svg> element found.";
  if (/<!ENTITY/i.test(source) || /<!DOCTYPE[^>]*\[/i.test(source)) {
    return "Entity declarations are not allowed in an SVG.";
  }
  if (/<\s*(script|foreignObject)[\s>]/i.test(source)) {
    return "<script> and <foreignObject> are not allowed in an SVG. Draw with shapes, paths, text, gradients and filters instead.";
  }
  const reference = /(?:xlink:href|href|src)\s*=\s*["']([^"']*)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = reference.exec(source))) {
    const value = match[1].trim();
    if (!value || value.startsWith("#") || /^data:image\//i.test(value)) continue;
    return `The SVG references "${value.slice(0, 120)}". An SVG rendered here may only reference an in-document #fragment or an inline data:image/ URI -- nothing fetched over the network. Rasterize or inline that asset first, or upload the finished image with sourceUrl instead.`;
  }
  return null;
}

/** Rasterizes hand-written SVG to PNG, the format the rest of the upload
 * path already understands (it is re-encoded to WebP downstream like any
 * other upload). Requires `sharp`, so it is only available on Node/Docker
 * runtimes and throws a clear error on Cloudflare Workers. */
export async function rasterizeSvg(source: string, size?: { width?: number; height?: number }): Promise<Buffer> {
  const sharp = await loadSharp();
  if (!sharp) {
    throw new Error("Server-side SVG rasterization requires sharp and is unavailable on Cloudflare Workers. Upload a PNG, JPEG, GIF, or WebP image instead.");
  }
  // density, not just resize: librsvg rasterizes at this DPI before any
  // scaling, so text and thin strokes come out sharp instead of being
  // rendered small and then enlarged.
  const pipeline = sharp(Buffer.from(source, "utf8"), { density: 144 });
  if (size?.width || size?.height) {
    pipeline.resize({ width: size.width, height: size.height, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
  }
  return pipeline.png().toBuffer();
}
