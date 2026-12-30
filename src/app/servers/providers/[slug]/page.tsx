import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ArrowUpRight, ArrowRight } from "lucide-react";
import SafeImage from "@/components/SafeImage";
import { directoryProvider, directorySnapshot, directoryProviders } from "@/lib/servers/directory";
import ServerFaqSection from "@/components/servers/ServerFaqSection";
import ProviderCards from "@/components/servers/ProviderCards";
import ProviderPlansSection from "@/components/servers/ProviderPlansSection";
import ProviderHighlights from "@/components/servers/ProviderHighlights";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import { formatMoney } from "@/lib/servers/pricing";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import ShareButton from "@/components/servers/ShareButton";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { seoTitle } from "@/lib/seoTitle";
import { metaFromDescription } from "@/lib/directoryFields";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await directoryProvider(slug);
  if (!p) return {};
  const title = `${p.name} VPS & Server Plans, Pricing and Review`;
  const description = metaFromDescription(p.content.summary || p.description);
  const url = `/servers/providers/${slug}`;
  return {
    title: seoTitle(title),
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title, description, url },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ProviderPage({ params }: Props) {
  const { slug } = await params;
  if (slug.length > 200) notFound();
  const p = await directoryProvider(slug);
  if (!p) notFound();

  const [{ products }, providers] = await Promise.all([directorySnapshot(), directoryProviders()]);
  const own = products.filter((v) => v.provider_id === p.id);
  const meta = providers.find((v) => v.id === p.id);
  const lastChecked = own.map((v) => Date.parse(v.price?.checked_at ?? "")).filter(Number.isFinite).sort((a, b) => b - a)[0];
  const otherProviders = providers.filter((v) => v.id !== p.id);
  const path = `/servers/providers/${slug}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: p.name,
      url: `${SITE_URL}${path}`,
      description: p.content.summary || p.description.slice(0, 300),
      ...(p.logo_url ? { logo: p.logo_url } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${p.name} server plans`,
      numberOfItems: own.length,
      itemListElement: own.map((v, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}${v.path}`,
        name: `${p.name} ${v.name}`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Servers", item: `${SITE_URL}/servers` },
        { "@type": "ListItem", position: 2, name: "Providers", item: `${SITE_URL}/servers/providers` },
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

  const trailingBrowseAll = (
    <Link href="/servers/providers" className="sd-provider-card sd-provider-viewall">
      <strong>Browse All Providers →</strong>
      <span>Compare providers side by side</span>
    </Link>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <ServerQuickSearch backTo={{ path: "/servers/providers", label: "All Providers" }} showHome homeSide="right" placeholder={`Search ${p.name} plans...`} />

      <section className="sd-provider-hero">
        <div className="sd-provider-hero-identity">
          {p.logo_url ? (
            <SafeImage src={p.logo_url} alt={`${p.name} logo`} width={64} height={64} className="sd-provider-hero-logo" />
          ) : (
            <span className="sd-provider-initial">{p.name[0]}</span>
          )}
          <div>
            <div className="sd-hero-title-row">
              <h1>{p.name}</h1>
              <span className="sd-title-share">
                <ShareButton path={path} title={`${p.name} server plans and pricing`} />
              </span>
            </div>
            <p className="sd-hero-by">
              <span className="sd-hero-badge">
                {meta?.categories[0] ? `${CATEGORY_LABELS[meta.categories[0]]} Provider` : "Hosting Provider"}
              </span>
              {p.content.regions.length > 0 && <span>{p.content.regions.join(" · ")}</span>}
            </p>
          </div>
          {p.content.summary && <p className="sd-provider-summary">{p.content.summary}</p>}
          <div className="sd-provider-pills">
            <span>
              {own.length} {own.length === 1 ? "Plan" : "Plans"}
            </span>
            {meta?.starting_price && (
              <span>
                From {formatMoney(meta.starting_price.amount, meta.starting_price.currency)}/
                {meta.starting_price.period === "month" ? "mo" : "hr"}
              </span>
            )}
            {meta?.management_summary && <span>{meta.management_summary}</span>}
            {p.content.regions.length > 0 && <span>{p.content.regions.join(" · ")}</span>}
            {Number.isFinite(lastChecked) && (
              <span>
                Verified {new Date(lastChecked).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
              </span>
            )}
          </div>
        </div>
        <div className="sd-provider-hero-cta">
          <a
            className="sf-button sf-button-primary sd-cta-large"
            href={`/servers/visit-provider/${p.id}`}
            rel="sponsored nofollow"
            target="_blank"
          >
            Visit {p.name} <ArrowUpRight size={18} />
          </a>
          {Number.isFinite(lastChecked) && (
            <p className="sd-renewal-note">
              <CheckCircle2 size={13} /> Pricing verified{" "}
              {new Date(lastChecked).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
            </p>
          )}
        </div>
      </section>

      <h2 className="sd-plans-heading">
        {p.name} Server Plans ({own.length})
      </h2>
      <ProviderPlansSection products={own} providerName={p.name} />
      <ProviderHighlights name={p.name} items={p.content.highlights} />
      <ServerFaqSection faqs={p.content.faqs} heading="Questions & Answers" />

      {otherProviders.length > 0 && (
        <section className="sd-results">
          <div className="sd-results-heading">
            <h2>Explore Other Providers</h2>
            <Link href="/servers/providers" className="sd-outline-btn">
              View all providers <ArrowRight size={15} />
            </Link>
          </div>
          <ProviderCards providers={otherProviders.slice(0, otherProviders.length <= 2 ? 2 : 5)} trailing={trailingBrowseAll} />
        </section>
      )}
      <p className="sd-disclosure">We may earn a commission through provider links.</p>
    </>
  );
}
