"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { FOUND_VIA_OPTIONS } from "@/lib/analyticsClassify";
import { ASK_SOURCE_EVENT, currentEngagedMs, sendFoundVia, sourceUnknown } from "@/lib/siteTracker";

// One-tap "How did you find this page?" for new visitors whose source the
// tracker could not see (no referrer, no UTM, no known app). Links opened
// from WhatsApp, Telegram, Discord and AI chat apps all look "direct", so
// the visitor's own answer is the only way to learn where they came from.
// Asked once per browser, after ~40s of reading, never over another popup.

const DONE_KEY = "im_found_via";
const READ_MS = 40_000;
const SKIP_PATHS = /^\/(console|account|login|signup|verify|checkout|pay|reset-password|forgot-password|oauth|unsubscribe)/;

function subscribeAsk(onChange: () => void) {
  window.addEventListener(ASK_SOURCE_EVENT, onChange);
  return () => window.removeEventListener(ASK_SOURCE_EVENT, onChange);
}

function alreadyAsked(): boolean {
  try {
    return !!localStorage.getItem(DONE_KEY);
  } catch {
    return true; // storage blocked: don't risk asking on every visit
  }
}

function markAsked(value: string) {
  try {
    localStorage.setItem(DONE_KEY, value);
  } catch {
    // ignore
  }
}

export default function FoundViaPrompt() {
  const pathname = usePathname();
  // True once the tracker hears this visit has no known source.
  const armed = useSyncExternalStore(subscribeAsk, sourceUnknown, () => false);
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState<string | null>(null);
  const [thanks, setThanks] = useState(false);

  useEffect(() => {
    if (!armed || open || SKIP_PATHS.test(pathname) || alreadyAsked()) return;
    const timer = window.setInterval(() => {
      if (currentEngagedMs() < READ_MS) return;
      if (document.querySelector('[aria-modal="true"]')) return; // wait for other popups
      window.clearInterval(timer);
      setOpen(true);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [armed, open, pathname]);

  function answer(key: string, text?: string) {
    sendFoundVia(key, text);
    markAsked(key);
    setThanks(true);
    window.setTimeout(() => setOpen(false), 1500);
  }

  function dismiss() {
    markAsked("dismissed");
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="How did you find this page?"
      className="fixed inset-x-4 bottom-4 z-[90] mx-auto max-w-sm rounded-2xl border border-line bg-paper p-4 text-ink shadow-2xl sm:inset-x-auto sm:left-6 sm:mx-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {thanks ? (
        <p className="py-2 text-center text-sm font-medium">Thank you! That helps a lot.</p>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold leading-snug">Quick question: how did you find this page?</p>
            <button type="button" onClick={dismiss} aria-label="Close" className="-m-1 rounded-full p-1 text-ink-soft hover:bg-line hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
          {other === null ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {FOUND_VIA_OPTIONS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => (key === "other" ? setOther("") : answer(key))}
                  className="rounded-full border border-line px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                answer("other", other);
              }}
            >
              <input
                autoFocus
                value={other}
                onChange={(e) => setOther(e.target.value)}
                maxLength={80}
                placeholder="Where? (optional)"
                className="min-w-0 flex-1 rounded-full border border-line bg-paper px-3 py-1.5 text-base sm:text-xs"
              />
              <button type="submit" className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-paper">Send</button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
