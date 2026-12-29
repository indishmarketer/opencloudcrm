"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";

// Player options YouTube still honours: no related videos from other
// channels, no annotation cards, inline playback on iPhone, a white progress
// bar instead of red. The title bar and the "Watch on YouTube" link can no
// longer be hidden on embeds, so they stay.
const PLAYER_PARAMS = "autoplay=1&rel=0&iv_load_policy=3&playsinline=1&color=white&modestbranding=1";

/** A YouTube video that costs one thumbnail until someone asks for it. The
 * real player is ~1MB of YouTube scripts, so it is only mounted on click
 * (and then autoplays, so the click still feels like pressing play).
 *
 * Once playing, the player keeps going while the visitor scrolls: it shrinks
 * into a corner window and grows back when its spot is in view again. The
 * iframe is rendered once into document.body and only repositioned, because
 * moving an iframe in the DOM reloads it, and because the hero's animated,
 * clipped ancestors would trap a position:fixed child. */
export default function LiteYouTube({ id, title, className = "" }: { id: string; title: string; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const [floating, setFloating] = useState(false);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const slot = useRef<HTMLDivElement>(null);

  // Track the slot's page position (not viewport position) while inline, so
  // the player scrolls with the page for free; re-measure on resize/layout.
  useLayoutEffect(() => {
    if (!playing || !slot.current) return;
    const el = slot.current;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [playing]);

  // Float once less than a third of the slot is on screen.
  useEffect(() => {
    if (!playing || !slot.current) return;
    const io = new IntersectionObserver(([e]) => setFloating(e.intersectionRatio < 0.35), { threshold: [0, 0.35, 1] });
    io.observe(slot.current);
    return () => io.disconnect();
  }, [playing]);

  const stop = () => { setPlaying(false); setFloating(false); };

  const player =
    playing && rect
      ? createPortal(
          <div
            className={
              floating
                ? "fixed bottom-4 right-4 z-[60] aspect-video w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl bg-ink shadow-[0_20px_50px_-12px_rgba(14,27,46,0.55)] ring-2 ring-white sm:bottom-6 sm:right-6"
                : `absolute z-20 overflow-hidden bg-ink ${className.replace(/\b(relative|absolute|fixed|sticky|z-\d+)\b/g, "")}`
            }
            style={floating ? undefined : { top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
          >
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${id}?${PLAYER_PARAMS}`}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
            {floating && (
              <div className="absolute right-1.5 top-1.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => slot.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
                  aria-label="Back to the video"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/80 text-white backdrop-blur transition-colors hover:bg-accent"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={stop}
                  aria-label="Close video"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/80 text-white backdrop-blur transition-colors hover:bg-accent"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={slot} className={`relative aspect-video w-full overflow-hidden bg-ink ${className}`}>
      {!playing && (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 h-full w-full cursor-pointer"
        >
          <Image
            src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
            alt=""
            fill
            sizes="(min-width: 1024px) 880px, 94vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <span className="absolute inset-0 bg-ink/10 transition-colors group-hover:bg-ink/0" />
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 shadow-[0_12px_32px_-8px_rgba(14,27,46,0.45)] transition-transform duration-300 group-hover:scale-110 md:h-20 md:w-20">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 h-7 w-7 fill-ink md:h-8 md:w-8">
              <path d="M8 5.5v13a1 1 0 0 0 1.52.85l10.4-6.5a1 1 0 0 0 0-1.7L9.52 4.65A1 1 0 0 0 8 5.5Z" />
            </svg>
          </span>
        </button>
      )}
      {floating && (
        <button
          type="button"
          onClick={() => slot.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
          className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-white/80"
        >
          Playing in the corner
        </button>
      )}
      {player}
    </div>
  );
}
