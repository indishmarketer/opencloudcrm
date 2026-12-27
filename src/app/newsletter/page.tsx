import type { Metadata } from "next";
import { Check } from "lucide-react";
import NewsletterSignupDialog from "@/components/NewsletterSignupDialog";
import NewsletterPreviewVisual from "@/components/NewsletterPreviewVisual";
import { SITE_NAME, OG_LOCALE, assetUrl } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";

const OG_IMAGE = assetUrl("newsletter/og-newsletter.png");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Newsletter by Indish Marketer",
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

const BENEFITS = [
  "One practical AI & automation lesson every Sunday",
  "Real cost breakdowns & systems I actually run",
  "Zero spam — unsubscribe in one click anytime",
];

export default function NewsletterPage() {
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top_left,var(--accent-soft),var(--paper)_65%)] py-16 sm:py-24 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <span className="inline-flex w-fit items-center rounded-full border border-accent/25 bg-accent-soft px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Weekly Sunday Dispatch
          </span>
          <h1 className="mt-5 text-balance font-display text-4xl font-bold leading-[1.06] tracking-[-0.035em] text-ink sm:text-5xl lg:text-[3.5rem]">
            Build systems you own. <span className="text-accent">Read every Sunday.</span>
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-base leading-[1.7] text-ink-soft sm:text-lg">
            Every Sunday, get one practical lesson on AI, marketing, or automation. See what I tried,
            what worked, and how you can use it in your own business.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-ink-soft">
            {BENEFITS.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <NewsletterSignupDialog
              label="Subscribe for free"
              title="Join the newsletter"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent px-8 py-3.5 text-sm font-semibold text-accent-on shadow-[0_14px_34px_-14px_var(--accent)] transition-all hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            />
          </div>
        </div>
        <NewsletterPreviewVisual />
      </div>
    </section>
  );
}
