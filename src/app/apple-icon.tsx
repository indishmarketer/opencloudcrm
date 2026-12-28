import { siteIconResponse } from "@/lib/siteIconResponse";

// See icon.tsx for why this has to be code-generated rather than a static
// apple-icon.png -- same reasoning, same Console -> Site identity ->
// Favicon field.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function AppleIcon() {
  return siteIconResponse(size.width);
}
