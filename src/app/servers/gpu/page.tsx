import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";

const title = "Compare GPU Server Rentals";
const description =
  "Find GPU rentals by model, VRAM per GPU, location, billable hours, and cost. Compare whole-instance rates, storage, and commitment terms.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/servers/gpu" },
  openGraph: {
    type: "website",
    title,
    description,
    url: "/servers/gpu",
    images: [{ url: "/servers/gpu/opengraph-image", width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/servers/gpu/opengraph-image"],
  },
};
export const dynamic = "force-dynamic";
export default function Page() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: `${SITE_URL}/servers/gpu`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <ServerFinderPage category="gpu" />
    </>
  );
}
