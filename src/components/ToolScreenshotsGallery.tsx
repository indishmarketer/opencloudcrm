"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setLightboxOpen(false);
      else if (event.key === "ArrowLeft") setActive((i) => (i - 1 + screenshots.length) % screenshots.length);
      else if (event.key === "ArrowRight") setActive((i) => (i + 1) % screenshots.length);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxOpen, screenshots.length]);

  if (!screenshots.length) return null;

  const index = Math.min(active, screenshots.length - 1);
  const current = screenshots[index];
  const currentAlt = screenshotAlt(toolName, current, alts, index);

  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-semibold text-ink">Screenshots</h2>
      <div className="mt-3 rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-7">
        <div className="relative mx-auto max-w-[520px]">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`View ${toolName} screenshot ${index + 1} full size`}
            className="group relative block aspect-video w-full overflow-hidden rounded-xl border border-line/80 bg-paper-soft/40 shadow-xs transition-shadow hover:shadow-md"
          >
            <SafeImage
              src={current}
              alt={currentAlt}
              fill
              sizes="(min-width: 640px) 520px, 100vw"
              className="object-contain"
            />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-medium text-paper opacity-0 transition-opacity group-hover:opacity-100">
              View full size
            </span>
          </button>

          {screenshots.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActive((index - 1 + screenshots.length) % screenshots.length)}
                aria-label="Previous screenshot"
                className="absolute -left-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-line bg-paper text-ink shadow-sm transition-colors hover:border-accent"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setActive((index + 1) % screenshots.length)}
                aria-label="Next screenshot"
                className="absolute -right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-line bg-paper text-ink shadow-sm transition-colors hover:border-accent"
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
              className={`relative aspect-video w-24 overflow-hidden rounded-xl border bg-white p-1 transition-all ${
                idx === index
                  ? "border-accent ring-2 ring-accent/25"
                  : "border-line opacity-75 hover:border-ink/40 hover:opacity-100"
              }`}
            >
              <SafeImage
                src={url}
                alt={screenshotAlt(toolName, url, alts, idx)}
                fill
                sizes="96px"
                className="rounded-lg object-cover object-top"
              />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setLightboxOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-label={`${toolName} screenshot viewer`}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close screenshot viewer"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-lg text-white transition-colors hover:bg-white/25"
          >
            ×
          </button>
          {screenshots.length > 1 && (
            <button
              type="button"
              onClick={() => setActive((index - 1 + screenshots.length) % screenshots.length)}
              aria-label="Previous screenshot"
              className="mr-3 hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 sm:grid"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <div className="relative aspect-video w-full max-w-5xl overflow-hidden rounded-2xl bg-black shadow-2xl">
            <SafeImage
              src={current}
              alt={currentAlt}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>
          {screenshots.length > 1 && (
            <button
              type="button"
              onClick={() => setActive((index + 1) % screenshots.length)}
              aria-label="Next screenshot"
              className="ml-3 hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 sm:grid"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
        </div>,
        document.body,
      )}
    </section>
  );
}
