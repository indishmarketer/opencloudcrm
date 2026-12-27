import type { Metadata } from "next";
import { sharePageMetadata } from "@/lib/ogImage";
import ContactClient from "./ContactClient";

export async function generateMetadata(): Promise<Metadata> {
  return sharePageMetadata("/contact", "Contact", "Ask about building your own business system, a course, or a payment. Your message goes directly to Indish Marketer.");
}

export default function ContactPage() {
  return (
    <div>
      <section className="border-b border-line/80 bg-[radial-gradient(ellipse_at_top_left,var(--accent-soft),var(--paper)_68%)] py-12 md:py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Direct message</p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
              Get in touch
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
              Tell me what you&apos;re trying to build, or what you&apos;re paying for that you&apos;d rather own. Questions about a course or a payment are fine here too. It comes straight to me, not a support queue, and I answer them myself.
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-12 md:py-16">
        <ContactClient />
      </main>
    </div>
  );
}
