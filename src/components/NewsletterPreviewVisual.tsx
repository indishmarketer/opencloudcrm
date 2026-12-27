"use client";

import { useEffect, useState } from "react";
import { Check, Mail, Sparkles } from "lucide-react";

const ISSUES = [
  {
    tag: "Sunday Issue #42",
    title: "How I replaced 6 monthly SaaS bills with one VPS and AI",
    excerpt: "The exact breakdown of what stayed, what got cut, and what the monthly server + API bill actually looks like.",
    points: ["Real cost breakdown", "Step-by-step architecture", "Zero fluff"],
  },
  {
    tag: "Sunday Issue #43",
    title: "Why AI agents work better when you own the database",
    excerpt: "What changes when your forms, emails, and CRM records all live in one place your assistant can query safely.",
    points: ["Cleaner lead flows", "Direct email delivery", "No Zapier tax"],
  },
  {
    tag: "Sunday Issue #44",
    title: "From plain text to a live product launch page in one afternoon",
    excerpt: "How I structure offers, test headlines, and ship landing pages without fighting page-builder bloat.",
    points: ["Conversion checklist", "Real page anatomy", "Copy you can adapt"],
  },
];

/** Animated Sunday issue preview for /newsletter. Loops cleanly through real
 * editorial topics like a product preview GIF without static collage art. */
export default function NewsletterPreviewVisual() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ISSUES.length);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = ISSUES[index];

  return (
    <div
      className="relative mx-auto w-full max-w-[460px] text-left"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[32px] bg-[radial-gradient(circle_at_70%_20%,color-mix(in_srgb,var(--accent)_24%,transparent),transparent_65%)] blur-2xl"
      />
      <div className="relative overflow-hidden rounded-[24px] border border-line bg-paper shadow-[0_28px_70px_-28px_rgba(27,26,23,0.22)]">
        <div className="flex items-center justify-between border-b border-line bg-paper-soft/75 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent text-accent-on">
              <Mail className="h-3.5 w-3.5" />
            </span>
            <span>Sunday Dispatch</span>
          </div>
          <div className="flex items-center gap-1.5">
            {ISSUES.map((issue, i) => (
              <button
                key={issue.tag}
                type="button"
                aria-label={`Preview ${issue.tag}`}
                onClick={() => {
                  setIndex(i);
                  setPaused(true);
                }}
                className={`h-2 rounded-full transition-all ${
                  i === index ? "w-6 bg-accent" : "w-2 bg-line hover:bg-ink-soft/40"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="h-[2px] w-full bg-paper-soft">
          {!paused && <div key={index} className="stage-progress-bar h-full w-full bg-accent" />}
        </div>

        <div key={current.tag} className="stage-enter p-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <Sparkles className="h-3 w-3" />
            {current.tag}
          </div>
          <h2 className="mt-4 font-display text-xl font-bold leading-snug tracking-tight text-ink">
            {current.title}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{current.excerpt}</p>

          <ul className="mt-5 space-y-2 border-t border-line pt-4">
            {current.points.map((point) => (
              <li key={point} className="flex items-center gap-2 text-xs font-medium text-ink">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Check className="h-2.5 w-2.5" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
