import { buildSafe } from "@/lib/db";
import { formatListingPrice, getDirectoryListingPrice } from "@/lib/directoryListingPrice";
import { OG_SIZE, renderDirectoryOgCard } from "@/lib/toolsOgImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Submit Your Tool to the Directory";
export const revalidate = 300;

export default async function Image() {
  const priceLabel = await buildSafe(
    async () => formatListingPrice((await getDirectoryListingPrice()).usd, "USD"),
    "$5",
  );

  return renderDirectoryOgCard({
    eyebrow: "Tool Submission",
    title: "Get Your Tool Listed",
    subtitle: "Paste your website URL to auto-fill details. No account required to submit.",
    badges: ["Free with Badge ($0)", `Express No-Badge (${priceLabel})`, "Hand-Tested Review"],
    dark: true,
  });
}
