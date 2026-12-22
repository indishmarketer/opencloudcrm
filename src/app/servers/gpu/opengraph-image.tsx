import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Compare GPU Server Rentals";

export default function Image() {
  return serverOgImage({
    eyebrow: "GPU Cloud Directory",
    title: "Compare GPU Server Rentals",
    subtitle: "Find GPU instances by model, VRAM per GPU, location, and hourly or monthly pricing.",
    stats: ["GPU Models", "VRAM & Storage", "Hourly & Monthly"],
  });
}
