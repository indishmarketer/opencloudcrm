import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Search and compare VPS, GPU and cloud servers";

export default function Image() {
  return serverOgImage({ eyebrow: "Server Directory", title: "Find the Right Server for Your Project", subtitle: "Search and compare VPS, GPU and cloud hosting plans with verified pricing.", stats: ["VPS", "GPU Servers", "Cloud & Dedicated"] });
}
