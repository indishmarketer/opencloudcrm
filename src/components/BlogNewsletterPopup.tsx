"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Turnstile from "@/components/Turnstile";
import EmailInput from "@/components/EmailInput";
import { detectEmailTypo } from "@/lib/emailValidation";

const DISMISSED_KEY = "im_blog_newsletter_dismissed";
const SUBSCRIBED_KEY = "im_newsletter_subscribed";

export default function BlogNewsletterPopup({
  postSlug,
  delayMs = 6000,
  timerOnly = false,
  context = "blog",
}: {
  postTitle?: string;
  postSlug?: string;
  delayMs?: number;
  timerOnly?: boolean;
  context?: "blog" | "guide";
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"form" | "otp" | "done">("form");
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const handleToken = useCallback((t: string) => setTurnstileToken(t), []);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const triggerArmed = useRef(true);

  const triggerOpen = useCallback(() => {
    if (!triggerArmed.current) return;
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(DISMISSED_KEY) || localStorage.getItem(SUBSCRIBED_KEY)) {
      triggerArmed.current = false;
      return;
    }
    triggerArmed.current = false;
    setOpen(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(DISMISSED_KEY) || localStorage.getItem(SUBSCRIBED_KEY)) {
      triggerArmed.current = false;
      return;
    }

    timerRef.current = setTimeout(() => {
      triggerOpen();
    }, delayMs);

    // 2. Scroll-depth trigger: 30% scroll through the article
    function onScroll() {
      const scrollY = window.scrollY;
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0 && scrollY / totalHeight >= 0.3) {
        triggerOpen();
      }
    }

    // 3. Desktop exit-intent trigger: mouse moving out top of viewport
    function onMouseLeave(e: MouseEvent) {
      if (e.clientY <= 0) {
        triggerOpen();
      }
    }

    if (!timerOnly) {
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("mouseleave", onMouseLeave);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseleave", onMouseLeave);
    };
  }, [triggerOpen, delayMs, timerOnly]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleDismiss();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function handleDismiss() {
    setOpen(false);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(DISMISSED_KEY, "1");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!turnstileToken) {
      setError("Please complete the verification check.");
      return;
    }

    // Auto-fix typo before submit if present
    const typoCheck = detectEmailTypo(email);
    const finalEmail = typoCheck.hasTypo && typoCheck.suggestedEmail ? typoCheck.suggestedEmail : email.trim();

    setStatus("submitting");
    setError("");

    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: finalEmail,
          source: postSlug ? `${context}-popup:${postSlug}` : `${context}-popup`,
          turnstileToken,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Could not subscribe. Please try again.");
      }

      setEmail(finalEmail);
      setStep(body.alreadySubscribed ? "done" : "otp");
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }


  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/60 p-4 sm:items-center backdrop-blur-sm transition-all"
      role="dialog"
      aria-modal="true"
      aria-label={context === "guide" ? "Get practical AI guides" : "Newsletter signup"}
      onClick={handleDismiss}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl border border-line bg-paper p-6 sm:p-8 text-ink shadow-2xl animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-paper-soft text-ink-soft transition-colors hover:bg-line hover:text-ink"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* ── STEP 1: SIGNUP FORM ────────────────────────────────────────── */}
        {step === "form" && (
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {context === "guide" ? "Get practical AI guides" : "Enjoying this read?"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              {context === "guide" ? "Get more guides on self-hosting, AI tools and useful automations. Subscribe for free." : "Get real marketing automations, open-source playbooks, and unfiltered case studies delivered straight to your inbox every week. Free, zero spam."}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="blog-popup-name" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                  Your name
                </label>
                <input
                  id="blog-popup-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Morgan"
                  className="mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-sm outline-none transition focus:border-ink"
                />
              </div>

              <div>
                <label htmlFor="blog-popup-email" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                  Email address
                </label>
                <div className="mt-1.5">
                  <EmailInput
                    id="blog-popup-email"
                    name="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={setEmail}
                    placeholder="you@domain.com"
                  />
                </div>
              </div>

              {status === "error" && error && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {error}
                </p>
              )}

              <div className="pt-1">
                <Turnstile onToken={handleToken} />
              </div>

              <button
                type="submit"
                disabled={status === "submitting" || !turnstileToken}
                className="w-full rounded-full bg-accent px-6 py-3.5 text-sm font-semibold text-accent-on shadow-[0_8px_20px_-10px_var(--accent)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {status === "submitting" ? "Sending confirmation..." : "Get free weekly insights"}
              </button>

              <p className="text-center text-[11px] text-ink-soft">
                {context === "guide" ? "Unsubscribe anytime." : "Join 5,000+ marketers. One-click unsubscribe anytime."}
              </p>
            </form>
          </div>
        )}

        {/* ── STEP 2: OTP VERIFICATION ──────────────────────────────────── */}
        {step === "otp" && (
          <div className="py-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-paper-soft text-2xl">
              ✉️
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
              Check your inbox
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              We sent a confirmation link to <strong className="text-ink">{email}</strong>. Open the email to confirm your subscription.
            </p>

          </div>
        )}

        {/* ── STEP 3: DONE ──────────────────────────────────────────────── */}
        {step === "done" && (
          <div className="py-6 text-center">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-3xl">
              🎉
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
              You&apos;re already subscribed
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              This email is already on the list for newsletter updates.
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              className="mt-6 rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-on shadow-[0_8px_20px_-10px_var(--accent)] transition hover:opacity-90"
            >
              Back to article
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
