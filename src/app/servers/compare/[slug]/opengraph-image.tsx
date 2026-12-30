import { directorySnapshot } from "@/lib/servers/directory";
import { productsFromCompareSlug } from "@/lib/servers/comparison";
import { formatMoney } from "@/lib/servers/pricing";
import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";
import { planFullName } from "@/lib/seoTitle";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Server plans compared side by side";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products } = await directorySnapshot().catch(() => ({ products: [] }));
  const chosen = productsFromCompareSlug(slug, products);
  if (chosen.length < 2) return serverOgImage({ eyebrow: "Server Comparison", title: "Compare Server Plans Side by Side" });
  return serverOgImage({
    eyebrow: "Side-by-side comparison",
    title: chosen.map((p) => planFullName(p.provider_name, p.name)).join(" vs "),
    stats: chosen.map((p) => p.price?.amount ? `${p.name}: ${formatMoney(p.price.amount, p.price.currency)}/${p.price.period === "month" ? "mo" : "hr"}` : p.name),
  });
}
