import { siteIconResponse } from "@/lib/siteIconResponse";

// A real image file (icon.png) can't branch on the console-configured
// favicon, and Next.js always places a static icon/favicon file ahead of
// anything generateMetadata() returns -- see resolve-metadata.js's
// leafSegmentStaticIcons.unshift(...), which put the old static file
// first in the <link> list regardless of what layout.tsx's metadata
// object said. A code-generated icon route is the only way to actually
// serve the owner's chosen favicon (Console -> Site identity -> Favicon).
// 64px covers a 32px tab icon on a 2x screen; anything bigger is wasted
// bytes on every page view.
export const size = { width: 64, height: 64 };
export const contentType = "image/png";
// DB-backed, so not static by default; revalidatePath("/", "layout") in
// the site-identity save route invalidates this immediately on save --
// this is only a safety net, matching sitemap.ts's same pattern.
export const revalidate = 300;

export default async function Icon() {
  return siteIconResponse(size.width);
}
