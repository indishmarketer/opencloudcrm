import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { defaultFilters } from "@/lib/servers/finder";
import { getPublicOffers, getPublicPlan } from "@/lib/servers/publicCatalog";
import { searchOffers } from "@/lib/servers/matching";
import ServerOfferCard from "@/components/servers/ServerOfferCard";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ providerSlug: string; planSlug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { providerSlug, planSlug } = await params;
  const plan = await getPublicPlan(providerSlug, planSlug);
  return plan ? { title: `${plan.provider_name} ${plan.name} — Specs & Pricing`, description: plan.description.slice(0, 155) || `Compare regional pricing and billing terms for ${plan.provider_name} ${plan.name}.`, alternates: { canonical: `/servers/plans/${providerSlug}/${planSlug}` } } : {};
}
export default async function PlanPage({ params }: Props) {
  const { providerSlug, planSlug } = await params;
  if (providerSlug.length > 200 || planSlug.length > 200) notFound();
  const plan = await getPublicPlan(providerSlug, planSlug);
  if (!plan) notFound();
  const offers = (await getPublicOffers()).filter((o) => o.provider.slug === providerSlug && o.plan.slug === planSlug);
  const matches = searchOffers(offers, { ...defaultFilters(plan.category), allowInterruptible: true, includeStale: true });
  const specs = [["CPU", `${plan.vcpu} vCPU · ${plan.cpu_allocation}`], ["System RAM", `${plan.ram_gb} GB`], ["Included storage", `${plan.storage_gb} GB · ${plan.storage_type}`], ["Management", plan.management.replaceAll("_", " ")], ["Architecture", plan.architecture], ...(plan.category === "gpu" ? [["GPU", `${plan.gpu_count} × ${plan.gpu_model}`], ["VRAM per GPU", `${plan.vram_gb} GB · not pooled`]] : [])];
  return <><Link href={`/servers/providers/${providerSlug}`} className="sf-back-link">← {plan.provider_name}</Link><header className="sf-page-heading"><p className="sf-eyebrow">{plan.provider_name} · {plan.category.toUpperCase()}</p><h1>{plan.name}</h1><p>Hardware specifications and regional offers from the published catalog. Review the billing details before renting.</p></header><dl className="sf-detail-specs">{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{plan.description && <article className="sf-prose"><h2>What to know about this plan</h2><p>{plan.description}</p></article>}<section className="sf-detail-offers"><h2>Regions & pricing</h2><p className="sf-disclosure">Default scenario: 730 billable hours, no additional storage or transfer, no selected IPv4 or backups. Stale and interruptible offers are labeled.</p>{matches.results.length ? <div className="sf-offer-list">{matches.results.map((match) => <ServerOfferCard key={match.offer.id} match={match} />)}</div> : <p className="sf-notice">There are no currently eligible prices for this plan.</p>}<Link href={plan.category === "gpu" ? "/servers/gpu" : "/servers/vps"} className="sf-button sf-button-light">Explore other {plan.category.toUpperCase()} options</Link></section><p className="sf-disclosure">We may earn commissions through provider links. Specifications do not establish measured performance or model compatibility. <Link href="/servers/methodology">Read the methodology.</Link></p></>;
}
