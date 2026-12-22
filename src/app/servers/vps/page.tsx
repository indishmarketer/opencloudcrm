import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";

const title = "Compare VPS Servers";
const description =
  "Compare published VPS offers by CPU, memory, storage, region, management, and estimated monthly costs. Check commitments, extras, and verified pricing sources.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/servers/vps" },
  openGraph: {
    type: "website",
    title,
    description,
    url: "/servers/vps",
    images: [{ url: "/servers/vps/opengraph-image", width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/servers/vps/opengraph-image"],
  },
};
export const dynamic = "force-dynamic";
export default function Page() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: `${SITE_URL}/servers/vps`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <ServerFinderPage category="vps" />
    </>
  );
}
