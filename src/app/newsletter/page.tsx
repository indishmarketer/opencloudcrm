import type { Metadata } from "next";
import NewsletterSignupDialog from "@/components/NewsletterSignupDialog";
import { SITE_NAME, OG_LOCALE, assetUrl } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { seoTitle } from "@/lib/seoTitle";

const OG_IMAGE = assetUrl("newsletter/og-newsletter.png");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: seoTitle(`The ${SITE_NAME} Newsletter`),
  description: `A practical Sunday newsletter about AI, marketing, automation, online business, and the systems behind them. Free from ${SITE_NAME}.`,
  alternates: { canonical: `${SITE_URL}/newsletter` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/newsletter`,
    siteName: SITE_NAME,
    locale: OG_LOCALE,
    title: `The ${SITE_NAME} Newsletter`,
    description: "One useful email every Sunday about building the system instead of renting it.",
    images: [{ url: OG_IMAGE, width: 1520, height: 800, alt: `The ${SITE_NAME} newsletter` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `The ${SITE_NAME} Newsletter`,
    description: "One useful email every Sunday about building the system instead of renting it.",
    images: [OG_IMAGE],
  },
};

export default function NewsletterPage() {
  return (
    <section className="grid min-h-[100svh] place-items-center bg-[radial-gradient(ellipse_at_top,var(--accent-soft),var(--paper)_65%)] px-6 py-16 text-center sm:py-24">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="text-balance font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
          Join the Indish Marketer newsletter
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed text-ink-soft sm:text-lg">
          Every Sunday, get one practical lesson on AI, marketing, or automation. See what I tried,
          what worked, and how you can use it in your own business.
        </p>
        <div className="mt-8">
          <NewsletterSignupDialog
            label="Subscribe for free"
            title="Join the newsletter"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-8 py-3 font-semibold text-accent-on transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          />
        </div>
      </div>
    </section>
  );
}
