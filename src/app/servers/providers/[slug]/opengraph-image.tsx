import { directoryProvider, directoryProviders } from "@/lib/servers/directory";
import { formatMoney } from "@/lib/servers/pricing";
import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Hosting provider plans and pricing";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await directoryProvider(slug).catch(() => null);
  if (!p) return serverOgImage({ eyebrow: "Server Directory", title: "Compare VPS, GPU & Cloud Servers" });
  const meta = (await directoryProviders().catch(() => [])).find((v) => v.id === p.id);
  const stats = [
    meta ? `${meta.product_count} ${meta.product_count === 1 ? "plan" : "plans"}` : null,
    meta?.starting_price ? `From ${formatMoney(meta.starting_price.amount, meta.starting_price.currency)}/${meta.starting_price.period === "month" ? "mo" : "hr"}` : null,
    meta?.management_summary ?? null,
  ].filter(Boolean) as string[];
  return serverOgImage({ eyebrow: "Hosting Provider", title: `${p.name} Server Plans`, subtitle: p.content.summary || undefined, stats, logoUrl: p.logo_url });
}
