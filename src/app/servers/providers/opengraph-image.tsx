import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "All Verified Hosting Providers";

export default function Image() {
  return serverOgImage({
    eyebrow: "Hosting Providers",
    title: "All Verified VPS & GPU Providers",
    subtitle: "Browse hosting providers side by side with verified plans, pricing, and management tiers.",
    stats: ["Verified Hosts", "VPS & GPU Plans", "Real Renewal Rates"],
  });
}
