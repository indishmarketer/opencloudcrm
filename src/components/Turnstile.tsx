"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          action?: string;
          callback: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
    /** Set by the root layout from the live (non-NEXT_PUBLIC_, so never
     * frozen into the build) TURNSTILE_SITE_KEY env var -- see
     * src/app/layout.tsx. Read here (not at module scope) so the
     * server-rendered pass and the client's first paint agree: both see
     * it as unset until this effect runs, avoiding a hydration mismatch. */
    __TURNSTILE_SITE_KEY__?: string;
  }
}

export default function Turnstile({
  onToken,
  dark = false,
  action,
}: {
  onToken: (token: string) => void;
  action?: string;
  /** True when this widget sits directly on a dark section background --
   * the status text (ink-soft/ink) is otherwise unreadable on dark. */
  dark?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rendered = useRef(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const siteKey = useSyncExternalStore(
    () => () => {},
    () => window.__TURNSTILE_SITE_KEY__ || undefined,
    () => undefined,
  );

  useEffect(() => {
    if (!siteKey) {
      // Not configured on this deployment -- the widget never renders, so
      // nothing will ever call onToken for us. Signal "not required" with a
      // non-empty placeholder so a caller gating its submit button on
      // "do we have a token yet" (e.g. AuthForm) isn't stuck disabled
      // forever. The server independently decides whether Turnstile is
      // actually required (see verifyTurnstile) -- it never trusts this
      // value, so a forged placeholder from a deployment that DOES have
      // Turnstile configured still fails verification server-side.
      onToken("turnstile-not-configured");
      return;
    }

    function render() {
      if (!window.turnstile || !ref.current || rendered.current) return;
      rendered.current = true;
      window.turnstile.render(ref.current, {
        sitekey: siteKey!,
        action,
        callback: (t) => {
          setState("ready");
          onToken(t);
        },
        "error-callback": () => {
          setState("error");
          onToken("");
        },
        "expired-callback": () => {
          setState("error");
          onToken("");
        },
      });
    }

    if (window.turnstile) {
      render();
    } else {
      const existing = document.getElementById("cf-turnstile-script");
      if (!existing) {
        const script = document.createElement("script");
        script.id = "cf-turnstile-script";
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
        script.async = true;
        script.onload = render;
        script.onerror = () => setState("error");
        document.head.appendChild(script);
      } else {
        existing.addEventListener("load", render);
      }
    }
  }, [siteKey, onToken, action]);

  if (!siteKey) return null;
  return (
    <div>
      <div ref={ref} />

      {state === "loading" && (
        <div className="mt-2.5 flex items-center gap-2.5">
          {/* 3D Loading Spinner */}
          <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
            <svg className="h-6 w-6 drop-shadow-sm" viewBox="0 0 40 40" fill="none">
              <defs>
                <linearGradient id="rim-light" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#faf1df" />
                  <stop offset="100%" stopColor="#e3bf84" />
                </linearGradient>
              </defs>
              <polygon
                points="20,2 36.6,11 36.6,29 20,38 3.4,29 3.4,11"
                stroke="url(#rim-light)"
                strokeWidth="3.5"
                fill="none"
              />
              <polygon
                points="20,2 36.6,11 36.6,29 20,38 3.4,29 3.4,11"
                stroke="#c2812f"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
                strokeDasharray="105"
                strokeDashoffset="70"
                style={{ animation: "turnstile-dash 1.8s ease-in-out infinite, turnstile-spin 1.8s linear infinite", transformOrigin: "50% 50%" }}
              />
            </svg>
          </div>
          <p className={`text-xs ${dark ? "text-white/70" : "text-ink-soft"}`}>Verifying you&apos;re human&hellip;</p>
        </div>
      )}

      {state === "ready" && (
        <div className="mt-2.5 flex items-center gap-2.5">
          {/* 3D Verified Badge */}
          <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
            <svg className="h-6 w-6 drop-shadow-md" viewBox="0 0 40 40" fill="none">
              <defs>
                <linearGradient id="badge-rim" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#c2812f" />
                  <stop offset="100%" stopColor="#7a4a14" />
                </linearGradient>
                <linearGradient id="badge-face" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#a8651f" />
                  <stop offset="100%" stopColor="#5f3a10" />
                </linearGradient>
              </defs>
              <polygon points="20,2 36.6,11 36.6,29 20,38 3.4,29 3.4,11" fill="url(#badge-rim)" />
              <polygon points="20,4.5 34.6,12.5 34.6,27.5 20,35.5 5.4,27.5 5.4,12.5" fill="url(#badge-face)" />
              
              <polyline
                points="12.5,20 17.5,25.5 27.5,14"
                stroke="#ffffff"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray="28"
                strokeDashoffset="28"
                style={{ animation: "turnstile-check 0.4s ease-out 0.15s forwards" }}
              />
            </svg>
          </div>
          <p className={`text-xs font-semibold ${dark ? "text-amber-300" : "text-accent"}`}>Verified</p>
        </div>
      )}

      {state === "error" && (
        <div className="mt-2.5 flex items-center gap-2.5">
          {/* 3D Error Badge */}
          <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
            <svg className="h-6 w-6 drop-shadow-md" viewBox="0 0 40 40" fill="none">
              <defs>
                <linearGradient id="badge-rim-err" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#f87171" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
                <linearGradient id="badge-face-err" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#991b1b" />
                </linearGradient>
              </defs>
              <polygon points="20,2 36.6,11 36.6,29 20,38 3.4,29 3.4,11" fill="url(#badge-rim-err)" />
              <polygon points="20,4.5 34.6,12.5 34.6,27.5 20,35.5 5.4,27.5 5.4,12.5" fill="url(#badge-face-err)" />
              
              <line x1="14.5" y1="14.5" x2="25.5" y2="25.5" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
              <line x1="25.5" y1="14.5" x2="14.5" y2="25.5" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <p className={`text-xs ${dark ? "text-red-400" : "text-red-600"}`}>
            Verification failed. If you&apos;re in a private/incognito window, try allowing
            third-party cookies, or use a regular window.
          </p>
        </div>
      )}
    </div>
  );
}
