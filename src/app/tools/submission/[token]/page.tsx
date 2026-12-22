import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listCategoriesWithCounts } from "@/lib/directory";
import { findSubmissionByToken } from "@/lib/directorySubmissions";
import { getCheckoutRegion } from "@/lib/checkoutRegion";
import { getDirectoryListingPrice, formatListingPrice } from "@/lib/directoryListingPrice";
import { getRazorpayKeyId } from "@/lib/razorpay";
import { getPaypalClientId } from "@/lib/paypal";
import { getBusiness } from "@/lib/businessProfile";
import { SITE_NAME } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import GuestSubmissionStatusClient from "@/components/GuestSubmissionStatusClient";
import type { SubmitCheckout } from "@/components/ToolSubmitForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tool Submission Status",
  robots: { index: false, follow: false },
};

export default async function GuestSubmissionStatusPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [submission, categories, listingPrice, business] = await Promise.all([
    findSubmissionByToken(token),
    listCategoriesWithCounts(),
    getDirectoryListingPrice(),
    getBusiness().catch(() => null),
  ]);

  if (!submission) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <div className="rounded-3xl border border-line bg-white p-8 shadow-xs">
          <h1 className="font-display text-2xl font-bold text-ink">
            Submission Link Expired or Not Found
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            Check the latest email we sent you for an updated link, or submit your tool again.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/tools"
              className="rounded-xl border border-line px-5 py-2.5 text-sm font-medium text-ink hover:border-ink"
            >
              Browse Tools Directory
            </Link>
            <Link
              href="/tools/submit"
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on hover:opacity-90"
            >
              Submit a Tool
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const priceLabel = formatListingPrice(listingPrice.usd, "USD");
  const region = await getCheckoutRegion(submission.submitted_by_user_id);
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
    name: submission.submitter_name || submission.name,
    email: submission.submitter_email || "",
    phone: null,
  };

  if (!categories) notFound();

  return (
    <GuestSubmissionStatusClient
      submission={submission}
      token={token}
      categories={categories}
      checkout={checkout}
      priceLabel={priceLabel}
      siteOrigin={SITE_URL}
      siteName={business?.brand || SITE_NAME}
    />
  );
}
