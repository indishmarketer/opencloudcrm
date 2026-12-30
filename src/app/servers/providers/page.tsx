import type { Metadata } from "next";
import { directoryProviders, directorySnapshot } from "@/lib/servers/directory";
import ProvidersDirectoryClient from "@/components/servers/ProvidersDirectoryClient";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { seoTitle } from "@/lib/seoTitle";

export const dynamic = "force-dynamic";
const title = "All Hosting Providers: Compare VPS, GPU & Cloud Hosts";
const description =
  "Browse every hosting provider in our directory and compare their VPS, GPU and cloud server plans, prices and features.";
export const metadata: Metadata = {
  title: seoTitle(title),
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

export default async function AllProvidersPage() {
  const [providers, { products }] = await Promise.all([
    directoryProviders(),
    directorySnapshot().catch(() => ({ products: [] })),
  ]);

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

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <ServerQuickSearch backTo={{ path: "/servers", label: "All Servers" }} placeholder="Search providers or plans..." />
      {providers.length ? (
        <ProvidersDirectoryClient providers={providers} products={products} />
      ) : (
        <p className="sf-notice">Providers will appear here when they are published.</p>
      )}
    </>
  );
}
