import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Compare VPS Servers";

export default function Image() {
  return serverOgImage({
    eyebrow: "VPS Directory",
    title: "Compare VPS Server Plans",
    subtitle: "Filter cloud VPS offers by vCPU, memory, storage, region, management, and monthly price.",
    stats: ["Verified Pricing", "vCPU & RAM", "Managed & Unmanaged"],
  });
}
