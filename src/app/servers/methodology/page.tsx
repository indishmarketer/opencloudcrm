import type { Metadata } from "next";
import Link from "next/link";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
import { dynamicOgCardUrl } from "@/lib/ogImage";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";

const title = "How Our Hosting Directory Works";
const description =
  "Partner coverage, product matching, manual prices, optional catalog-only AI assistance and affiliate disclosure.";
const ogImg = dynamicOgCardUrl({ title, description, eyebrow: "Server Directory" });

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/servers/methodology" },
  openGraph: {
    type: "website",
    title,
    description,
    url: "/servers/methodology",
    images: [{ url: ogImg, width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [ogImg],
  },
};
export default function Page(){
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url: `${SITE_URL}/servers/methodology`,
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    <ServerQuickSearch/><header className="sf-page-heading"><h1>Helpful choices.<br/>Clear information.</h1><p>How our directory matches products, records prices and explains its limits.</p></header><article className="sf-prose"><h2>A curated partner directory</h2><p>We list hosting products from approved partners for applications, automations and AI workloads. We may earn a commission through our links. This is a selected catalog, not a search of every hosting provider. Commission does not change search matching.</p><h2>Browse first, search when you need to</h2><p>Published products appear without requiring a search. Categories separate VPS, GPU servers and cloud application hosting. Product pages explain the recorded specifications, management, uses, limitations and terms. Missing information stays unknown.</p><h2>Matching your request</h2><p>Native search recognizes provider names, product names, aliases and supported requirements. A specified provider or product restricts the results. Unknown hardware cannot satisfy a minimum. For a budget, specify a currency and month or hour. Only a recorded price checked within seven days can satisfy a strict budget. A displayed base price may still require upfront payment, commitment, taxes or extras; read the product terms.</p><h2>Optional search assistance</h2><p>When native search cannot resolve a request, protected AI assistance may interpret it using compact summaries of published products. It receives no drafts, internal notes or affiliate destinations. It has no web-search tools. The server validates selected products and recorded requirements before showing results. AI can make mistakes; a suggestion is a starting point, not a guarantee of compatibility or performance.</p><p>Some requests may be processed by configured AI providers. Bot verification, request limits, caching and daily allowances protect this feature. If assistance is unavailable, you can still browse and use native search.</p><h2>Manual prices and useful comparisons</h2><p>Prices are entered and checked by the editor. Read the checked date, source, billing period, promotional conditions, full upfront payment and renewal amount. Missing prices are never zero. We do not convert currencies or present unlike billing periods as equivalent. Products remain browsable when their prices are missing or old.</p><h2>Before you purchase</h2><p>Check the provider’s current checkout, taxes, region, management scope, cancellation terms, data transfer, backups and retained storage. For GPU hosting, confirm the software and VRAM per device; several GPUs do not automatically provide one pooled memory space. Recorded specifications are not independent benchmarks. We do not reserve capacity.</p><p><Link href="/servers">Browse the directory</Link>.</p></article></>;}
