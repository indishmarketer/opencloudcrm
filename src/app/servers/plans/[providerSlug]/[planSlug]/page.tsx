import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, TriangleAlert, Plus, Minus, ArrowUpRight, Star } from "lucide-react";
import SafeImage from "@/components/SafeImage";
import { directoryProduct, directorySnapshot } from "@/lib/servers/directory";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/servers/editorial";
import ServerFaqSection from "@/components/servers/ServerFaqSection";
import DirectoryCards, { ProductPrice, ProductCompare } from "@/components/servers/DirectoryCards";
import {
  buildPlanHardwareStrip,
  findSimilarServerPlans,
  sortProductsLowToHigh,
  specificPlanBadge,
} from "@/lib/servers/alternatives";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import ServerSplitList from "@/components/servers/ServerSplitList";
import TechSpecsTable from "@/components/servers/TechSpecsTable";
import SpecGrid from "@/components/servers/SpecGrid";
import ShareButton from "@/components/servers/ShareButton";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { fitTitle, planFullName, seoTitle } from "@/lib/seoTitle";
import { metaFromDescription } from "@/lib/directoryFields";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ providerSlug: string; planSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { providerSlug, planSlug } = await params;
  const p = await directoryProduct(providerSlug, planSlug);
  if (!p) return {};
  const title = `${planFullName(p.provider_name, p.name)} Pricing, Specs & Review`;
  const description = metaFromDescription(p.content.summary || p.description);
  const url = `/servers/plans/${providerSlug}/${planSlug}`;
  return {
    title: seoTitle(fitTitle(title, `${planFullName(p.provider_name, p.name)} Pricing & Specs`, `${planFullName(p.provider_name, p.name)} Pricing`)),
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title, description, url },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PlanPage({ params }: Props) {
  const { providerSlug, planSlug } = await params;
  if (providerSlug.length > 200 || planSlug.length > 200) notFound();
  const p = await directoryProduct(providerSlug, planSlug);
  if (!p) notFound();

  const { products } = await directorySnapshot();
  const doc = products.find((v) => v.id === p.id);
  const sameProviderSorted = sortProductsLowToHigh(products.filter((v) => v.provider_id === p.provider_id));
  const currentIdx = sameProviderSorted.findIndex((v) => v.id === p.id);
  const nextPlan =
    sameProviderSorted.length > 1 && currentIdx >= 0
      ? sameProviderSorted[(currentIdx + 1) % sameProviderSorted.length]
      : null;

  const plain = (v?: string) => v?.replace(/\s*\badvertised\b/gi, "").trim();
  const { items: specs, usedFacts } = buildPlanHardwareStrip({
    category: p.category,
    management: p.management,
    vcpu: p.vcpu,
    ram_gb: p.ram_gb,
    storage_gb: p.storage_gb,
    storage_type: p.storage_type,
    gpu_model: p.gpu_model,
    gpu_count: p.gpu_count,
    vram_gb: p.vram_gb,
    content: p.content,
  });

  const techRows: [string, string][] = [
    ["Management", p.management.replaceAll("_", " ")],
    ...p.content.facts
      .filter((f: { label: string; value: string }) => !usedFacts.has(f))
      .map((f: { label: string; value: string }) => [f.label, plain(f.value) || f.value] as [string, string]),
  ];

  const similar = findSimilarServerPlans(
    {
      id: p.id,
      category: p.category,
      management: p.management,
      provider_id: p.provider_id,
      ram_gb: p.ram_gb,
      vcpu: p.vcpu,
      price: doc?.price,
    },
    products,
    3,
  );
  const similarHeading = `Similar ${p.ram_gb ? `${p.ram_gb} GB ` : ""}${p.management === "managed" ? "& Managed " : ""}Alternatives`;

  const path = `/servers/plans/${providerSlug}/${planSlug}`;
  const price = doc?.price;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: planFullName(p.provider_name, p.name),
      description: p.content.summary || p.description.slice(0, 300),
      url: `${SITE_URL}${path}`,
      category: CATEGORY_LABELS[p.category as ProductCategory],
      brand: { "@type": "Brand", name: p.provider_name },
      ...(doc?.logo_url ? { image: doc.logo_url } : {}),
      ...(price?.amount
        ? {
            offers: {
              "@type": "Offer",
              price: String(price.amount),
              priceCurrency: price.currency,
              url: `${SITE_URL}${path}`,
              availability: "https://schema.org/InStock",
              ...(price.checked_at
                ? { priceValidUntil: new Date(Date.parse(price.checked_at) + 30 * 86400000).toISOString().slice(0, 10) }
                : {}),
            },
          }
        : {}),
      additionalProperty: specs.map((s) => ({ "@type": "PropertyValue", name: s.label, value: s.value })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Servers", item: `${SITE_URL}/servers` },
        { "@type": "ListItem", position: 2, name: p.provider_name, item: `${SITE_URL}/servers/providers/${providerSlug}` },
        { "@type": "ListItem", position: 3, name: p.name, item: `${SITE_URL}${path}` },
      ],
    },
    ...(p.content.faqs.length
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: p.content.faqs.map((f: { question: string; answer: string }) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer },
            })),
          },
        ]
      : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <ServerQuickSearch
        backTo={{ path: `/servers/providers/${providerSlug}`, label: p.provider_name }}
        nextTo={nextPlan ? { path: nextPlan.path, label: nextPlan.name } : null}
        placeholder="Search servers..."
      />

      <section className="sd-hero-detail">
        <div className="sd-hero-identity">
          {doc?.logo_url ? (
            <SafeImage src={doc.logo_url} alt={`${p.provider_name} logo`} width={56} height={56} className="sd-hero-logo" />
          ) : (
            <span className="sd-provider-initial sd-hero-logo">{p.provider_name[0]}</span>
          )}
          <div>
            <div className="sd-hero-title-row">
              <h1>{p.name}</h1>
              <span className="sd-title-share">
                <ShareButton path={path} title={`${planFullName(p.provider_name, p.name)}: pricing and specs`} />
              </span>
            </div>
            <p className="sd-hero-by">
              <span className="sd-hero-badge">{specificPlanBadge(p.category, p.management, p.facts)}</span>
              <span>by {p.provider_name}</span>
              {p.content.rating !== null && (
                <>
                  <span aria-hidden>·</span>
                  <span className="sd-hero-rating">
                    <Star size={15} fill="currentColor" />
                    <strong>{p.content.rating.toFixed(1)}</strong>
                  </span>
                </>
              )}
            </p>
          </div>
          {p.content.summary && <p className="sd-hero-summary">{p.content.summary}</p>}
        </div>

        <div className="sd-hero-price">
          {doc && <ProductPrice product={doc} detailed />}
          <div className="sd-detail-actions">
            <Link className="sf-button sf-button-primary sd-cta-large" href={`/servers/visit/${p.id}`} rel="sponsored nofollow">
              Visit Provider <ArrowUpRight size={18} />
            </Link>
            {doc && <ProductCompare product={doc} large />}
          </div>
        </div>
      </section>

      <p className="sd-section-label">Hardware specifications</p>
      <SpecGrid items={specs} />

      <ServerSplitList
        title="Best For & Limitations"
        leftLabel="Best For"
        leftItems={p.content.best_for}
        leftIcon={Check}
        leftClass="sd-check-list"
        rightLabel="Limitations"
        rightItems={p.content.limitations}
        rightIcon={TriangleAlert}
        rightClass="sd-warn-list"
      />

      <TechSpecsTable rows={techRows} />

      <ServerSplitList
        title="Pros & Cons"
        leftLabel="Pros"
        leftItems={p.content.pros}
        leftIcon={Plus}
        leftClass="sd-check-list"
        rightLabel="Cons"
        rightItems={p.content.cons}
        rightIcon={Minus}
        rightClass="sd-minus-list"
      />

      {similar.length > 0 && (
        <section className="sd-results">
          <div className="sd-results-heading">
            <h2>{similarHeading}</h2>
          </div>
          <DirectoryCards products={similar} />
        </section>
      )}

      <ServerFaqSection faqs={p.content.faqs} heading="Frequently Asked Questions" />
      <p className="sd-disclosure">
        We may earn a commission through our links. Specifications do not establish measured performance or model compatibility. Confirm the price and terms before purchasing.
      </p>
    </>
  );
}
