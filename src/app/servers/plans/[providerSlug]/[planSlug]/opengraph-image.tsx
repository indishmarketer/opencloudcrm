import { directoryProduct, directorySnapshot } from "@/lib/servers/directory";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { formatMoney } from "@/lib/servers/pricing";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/servers/editorial";
import { serverOgImage, OG_SIZE } from "@/lib/servers/ogImage";
import { cpuCountLabel } from "@/lib/servers/format";
import { planFullName } from "@/lib/seoTitle";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Server plan details and pricing";

export default async function Image({ params }: { params: Promise<{ providerSlug: string; planSlug: string }> }) {
  const { providerSlug, planSlug } = await params;
  const p = await directoryProduct(providerSlug, planSlug).catch(() => null);
  if (!p) return serverOgImage({ eyebrow: "Server Directory", title: "Compare VPS, GPU & Cloud Servers" });
  const doc = (await directorySnapshot().catch(() => ({ products: [] as DirectoryProduct[], version: "0" }))).products.find((v) => v.id === p.id);
  const stats = [
    doc?.price?.amount ? `${formatMoney(doc.price.amount, doc.price.currency)}/${doc.price.period === "month" ? "mo" : "hr"}` : null,
    p.vcpu ? cpuCountLabel(p.vcpu,p.content.facts) : null,
    p.ram_gb ? `${p.ram_gb} GB RAM` : null,
    p.storage_gb ? `${p.storage_gb} GB ${p.storage_type === "unknown" ? "" : p.storage_type.toUpperCase()}`.trim() : null,
  ].filter(Boolean) as string[];
  return serverOgImage({ eyebrow: `${p.provider_name} · ${CATEGORY_LABELS[p.category as ProductCategory]}`, title: planFullName(p.provider_name, p.name), subtitle: p.content.summary || undefined, stats, logoUrl: doc?.logo_url });
}
