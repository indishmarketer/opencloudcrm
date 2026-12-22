"use client";

import { useState } from "react";
import SafeImage from "@/components/SafeImage";
import { screenshotAlt } from "@/lib/directoryFields";

export default function ToolScreenshotsGallery({
  toolName,
  screenshots,
  alts,
}: {
  toolName: string;
  screenshots: string[];
  alts: Record<string, string>;
}) {
  const [active, setActive] = useState(0);
  if (!screenshots.length) return null;

  const index = Math.min(active, screenshots.length - 1);
  const current = screenshots[index];
  const currentAlt = screenshotAlt(toolName, current, alts, index);

  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-semibold text-ink">Screenshots</h2>
      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper p-3 shadow-xs sm:p-4">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-paper-soft/40">
          <SafeImage
            src={current}
            alt={currentAlt}
            fill
            sizes="(min-width: 1024px) 920px, 100vw"
            className="object-contain"
          />
          {screenshots.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActive((index - 1 + screenshots.length) % screenshots.length)}
                aria-label="Previous screenshot"
                className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-paper/90 text-ink shadow-sm backdrop-blur-xs transition-colors hover:border-accent"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setActive((index + 1) % screenshots.length)}
                aria-label="Next screenshot"
                className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-paper/90 text-ink shadow-sm backdrop-blur-xs transition-colors hover:border-accent"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {screenshots.length > 1 && (
        <div className="mt-3.5 flex flex-wrap justify-center gap-3">
          {screenshots.map((url, idx) => (
            <button
              key={url}
              type="button"
              onClick={() => setActive(idx)}
              aria-label={`Show screenshot ${idx + 1}`}
              aria-pressed={idx === index}
              className={`relative aspect-video w-28 overflow-hidden rounded-xl border bg-paper p-1 transition-all ${
                idx === index
                  ? "border-accent ring-2 ring-accent/25"
                  : "border-line opacity-75 hover:border-ink/40 hover:opacity-100"
              }`}
            >
              <SafeImage
                src={url}
                alt={screenshotAlt(toolName, url, alts, idx)}
                fill
                sizes="112px"
                className="rounded-lg object-cover object-top"
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
