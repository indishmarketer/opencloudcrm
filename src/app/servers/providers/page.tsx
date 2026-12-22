import type { Metadata } from "next";
import { directoryProviders } from "@/lib/servers/directory";
import ProviderCards from "@/components/servers/ProviderCards";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";

export const dynamic = "force-dynamic";
const title = "All Hosting Providers: Compare VPS, GPU & Cloud Hosts";
const description =
  "Browse every hosting provider in our directory and compare their VPS, GPU and cloud server plans, prices and features.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/servers/providers" },
  openGraph: {
    type: "website",
    title: "All Hosting Providers",
    description,
    url: "/servers/providers",
    images: [{ url: "/servers/providers/opengraph-image", width: 1200, height: 630, alt: "All Hosting Providers" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "All Hosting Providers",
    description,
    images: ["/servers/providers/opengraph-image"],
  },
};
export default async function AllProvidersPage(){
  const providers=await directoryProviders();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "All Hosting Providers",
    description,
    url: `${SITE_URL}/servers/providers`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: providers.length,
      itemListElement: providers.map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: p.name,
        url: `${SITE_URL}/servers/providers/${p.slug}`,
      })),
    },
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    <ServerQuickSearch showHome/>
    <header className="sf-page-heading"><h1>All Providers</h1><p>Browse {providers.length} verified hosting {providers.length===1?'provider':'providers'}.</p></header>
    {providers.length?<div className="sd-results"><ProviderCards providers={providers}/></div>:<p className="sf-notice">Providers will appear here when they are published.</p>}
  </>;
}
