import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { defaultFilters } from "@/lib/servers/finder";
import { getPublicOffers, getPublicProvider } from "@/lib/servers/publicCatalog";
import { searchOffers } from "@/lib/servers/matching";
import ServerOfferCard from "@/components/servers/ServerOfferCard";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const provider = await getPublicProvider(slug);
  return provider ? { title: `${provider.name} VPS & GPU Plans`, description: provider.description.slice(0, 155) || `Compare published server offers from ${provider.name}, with pricing sources, hardware, and cost assumptions.`, alternates: { canonical: `/servers/providers/${provider.slug}` } } : {};
}
export default async function ProviderPage({ params }: Props) {
  const { slug } = await params;
  if (slug.length > 200) notFound();
  const provider = await getPublicProvider(slug);
  if (!provider) notFound();
  const matches = searchOffers(await getPublicOffers(), { ...defaultFilters(), provider: slug, allowInterruptible: true, includeStale: true });
  return <><Link href="/servers" className="sf-back-link">← All servers</Link><header className="sf-page-heading"><p className="sf-eyebrow">Listed partner</p><h1>{provider.name}</h1><p>Published VPS and GPU offers, with original pricing sources and visible billing assumptions.</p></header>{provider.description && <article className="sf-prose"><h2>About this provider</h2><p>{provider.description}</p></article>}<section className="sf-detail-offers"><h2>Published regional offers</h2><p className="sf-disclosure">Default scenario: 730 billable hours, no additional storage or transfer, no selected IPv4 or backups. Interruptible and stale offers are labeled. Adjust requirements in the finder.</p>{matches.results.length ? <div className="sf-offer-list">{matches.results.map((match) => <ServerOfferCard key={match.offer.id} match={match} />)}</div> : <p className="sf-notice">No currently eligible prices are available for this provider.</p>}<p className="sf-disclosure">We may earn commissions through provider links. <Link href="/servers/methodology">How we compare.</Link></p><Link href="/servers" className="sf-button sf-button-primary">Compare in the finder</Link></section></>;
}
