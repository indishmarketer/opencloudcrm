import type { Metadata } from "next";
import { sharePageMetadata } from "@/lib/ogImage";
import ContactClient from "./ContactClient";
import SkyBackdrop from "@/components/SkyBackdrop";

export async function generateMetadata(): Promise<Metadata> {
  return sharePageMetadata("/contact", "Contact", "Ask about building your own business system, a course, or a payment. Your message goes directly to Indish Marketer.");
}

export default function ContactPage() {
  return (
    <>
      {/* Same sky band as the page-title block's "sky" look. */}
      <section className="mb-2 px-2 pt-2 sm:px-4 sm:pt-4">
        <div className="sky-panel sky-panel-compact rounded-[22px] sm:rounded-[28px]">
          <SkyBackdrop />
          <div className="mx-auto max-w-6xl px-6 pt-14 sm:pt-20">
            <div className="max-w-3xl">
              <h1 className="hero-sky-title font-display text-4xl font-semibold text-white sm:text-5xl">Get in touch</h1>
              <p className="hero-sky-text mt-5 text-base leading-relaxed text-white/90 sm:text-lg">
                Tell me what you&apos;re trying to build, or what you&apos;re paying for that you&apos;d rather own. Questions about a course or a payment are fine here too. It comes straight to me, not a support queue, and I answer them myself.
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-10 md:py-14">
        <ContactClient />
      </main>
    </>
  );
}
