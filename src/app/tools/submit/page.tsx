import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { listCategoriesWithCounts } from "@/lib/directory";
import ToolSubmitForm, { type SubmitCheckout } from "@/components/ToolSubmitForm";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_NAME, OG_LOCALE } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { getCheckoutRegion, accountPhone } from "@/lib/checkoutRegion";
import { getRazorpayKeyId } from "@/lib/razorpay";
import { getPaypalClientId } from "@/lib/paypal";
import { getDirectoryListingPrice, formatListingPrice } from "@/lib/directoryListingPrice";
import DirectoryListingInProgress, { type InProgressListing } from "@/components/DirectoryListingInProgress";
import { getPublishedPage } from "@/lib/sitePages";
import { getBusiness } from "@/lib/businessProfile";
import { seoTitle } from "@/lib/seoTitle";

const TITLE = `Submit Your Tool to the ${SITE_NAME} Directory`;

export async function generateMetadata(): Promise<Metadata> {
  const price = formatListingPrice((await getDirectoryListingPrice()).usd, "USD");
  const description = `List your AI tool, SaaS, API, or open source project in the ${SITE_NAME} tools directory. Free with our badge on your site, or ${price} for a no-badge listing. No account needed.`;
  return {
    title: seoTitle(TITLE),
    description,
    alternates: { canonical: "/tools/submit" },
    openGraph: {
      type: "website",
      title: TITLE,
      description,
      url: "/tools/submit",
      siteName: SITE_NAME,
      locale: OG_LOCALE,
      images: [{ url: "/tools/submit/opengraph-image", width: 1200, height: 630, alt: TITLE }],
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description,
      images: ["/tools/submit/opengraph-image"],
    },
  };
}

export default async function SubmitToolPage() {
  if (!(await getPublishedPage("/tools"))) notFound();

  const [session, categories, subResult, listingPrice, business] = await Promise.all([
    getSession(),
    listCategoriesWithCounts(),
    pool.query<{ subcategory: string }>(
      "SELECT DISTINCT subcategory FROM directory_tools WHERE subcategory IS NOT NULL AND trim(subcategory) <> '' ORDER BY subcategory ASC",
    ),
    getDirectoryListingPrice(),
    getBusiness().catch(() => null),
  ]);

  const priceLabel = formatListingPrice(listingPrice.usd, "USD");
  const [region, phone, userIdentity, mine] = await Promise.all([
    getCheckoutRegion(session?.userId ?? null),
    session ? accountPhone(session.userId) : Promise.resolve(null),
    session
      ? pool.query<{ name: string | null }>("SELECT name FROM users WHERE id = $1", [session.userId])
      : Promise.resolve({ rows: [] as { name: string | null }[] }),
    session
      ? pool.query<InProgressListing>(
          `SELECT t.id, t.name, t.status, t.listing_tier, t.paid_at, t.slug, c.slug AS category_slug
           FROM directory_tools t JOIN directory_categories c ON c.id = t.category_id
           WHERE t.submitted_by_user_id = $1
             AND t.status IN ('pending', 'approved_unpaid', 'changes_requested')
           ORDER BY t.created_at DESC`,
          [session.userId],
        )
      : Promise.resolve({ rows: [] as InProgressListing[] }),
  ]);

  const razorpayKeyId = getRazorpayKeyId();
  const paypalClientId = getPaypalClientId();
  const usable =
    region.method === "razorpay" && razorpayKeyId && listingPrice.prices.inr
      ? ("razorpay" as const)
      : region.method === "paypal" && paypalClientId
      ? ("paypal" as const)
      : null;

  const checkout: SubmitCheckout = {
    method: usable,
    amount: usable === "razorpay" ? listingPrice.prices.inr || 0 : listingPrice.usd,
    currency: usable === "razorpay" ? "INR" : "USD",
    razorpayKeyId: usable === "razorpay" ? razorpayKeyId : null,
    paypalClientId: usable === "paypal" ? paypalClientId : null,
    name: userIdentity.rows[0]?.name || "",
    email: session?.email || "",
    phone,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tools Directory", item: `${SITE_URL}/tools` },
          { "@type": "ListItem", position: 3, name: "Submit Your Tool", item: `${SITE_URL}/tools/submit` },
        ],
      },
      {
        "@type": "WebPage",
        name: TITLE,
        url: `${SITE_URL}/tools/submit`,
        description: `Submit a software or AI tool to the ${SITE_NAME} directory without needing an account.`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      {mine.rows.length > 0 && (
        <DirectoryListingInProgress
          listings={mine.rows}
          checkout={checkout}
          priceLabel={priceLabel}
        />
      )}
      <ToolSubmitForm
        categories={categories}
        subcategories={subResult.rows.map((r) => r.subcategory)}
        checkout={checkout}
        priceLabel={priceLabel}
        siteOrigin={SITE_URL}
        siteName={business?.brand || SITE_NAME}
        defaultEmail={session?.email || ""}
      />
    </div>
  );
}
