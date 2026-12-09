"use client";

import { useCallback, useState } from "react";
import Turnstile from "@/components/Turnstile";
import EmailInput from "@/components/EmailInput";
import { detectEmailTypo } from "@/lib/emailValidation";

type Step = "idle" | "submitting" | "verify" | "already" | "error";

export default function NewsletterSignupForm({ onComplete }: { onComplete?: (title: string) => void }) {
  const [step, setStep] = useState<Step>("idle");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [challenge, setChallenge] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const handleToken = useCallback((t: string) => setToken(t), []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    // Check for common typos before submitting
    const typo = detectEmailTypo(email);
    let finalEmail = email.trim().toLowerCase();
    if (typo.hasTypo && typo.suggestedEmail) {
      finalEmail = typo.suggestedEmail;
      setEmail(finalEmail);
    }

    setStep("submitting");
    setErrorMsg("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: finalEmail, turnstileToken: token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong. Please try again.");
        setStep("error");
        return;
      }
      setStep(data.alreadySubscribed ? "already" : "verify");
      onComplete?.(data.alreadySubscribed ? "You’re already subscribed" : "Check your inbox");
    } catch {
      setErrorMsg("Network error. Please check your connection and try again.");
      setStep("error");
    } finally {
      setToken("");
      setChallenge((value) => value + 1);
    }
  }

  if (step === "already") {
    return (
      <div role="status" className="py-6 text-center">
        <h2 className="font-display text-2xl font-semibold">You&apos;re already subscribed</h2>
        <p className="mt-2 text-sm text-ink-soft">This email is already on the list. You&apos;re all set for the next issue.</p>
      </div>
    );
  }

  if (step === "verify") {
    return (
      <div role="status" className="px-2 py-8 text-center sm:py-10">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-paper-soft">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
        </div>
        <h2 className="font-display text-3xl font-semibold">Check your inbox</h2>
        <p className="mt-2 text-sm text-ink-soft">
          We sent a confirmation link to <strong className="text-ink">{email}</strong>. Click it
          to confirm your subscription and start receiving the newsletter.
        </p>
        <p className="mt-3 text-xs text-ink-soft">
          Can&apos;t find it? Check your spam or promotions folder.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor="nl-name" className="sr-only">Your name</label>
        <input
          id="nl-name"
          type="text"
          autoComplete="given-name"
          placeholder="Your first name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={step === "submitting"}
          className="w-full rounded-xl border border-line bg-paper px-4 py-3 text-sm outline-none transition focus:border-ink disabled:opacity-60"
        />
      </div>
      <div>
        <label htmlFor="nl-email" className="sr-only">Email address</label>
        <EmailInput
          id="nl-email"
          name="email"
          autoComplete="email"
          placeholder="Your email address"
          required
          value={email}
          onChange={setEmail}
          disabled={step === "submitting"}
          className="w-full rounded-xl border border-line bg-paper px-4 py-3 text-sm outline-none transition focus:border-ink disabled:opacity-60"
        />
      </div>

      <Turnstile key={challenge} onToken={handleToken} />

      {errorMsg && (
        <p role="alert" className="text-sm text-red-600">{errorMsg}</p>
      )}

      <button
        type="submit"
        disabled={step === "submitting" || !token}
        className="w-full rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-on shadow-[0_8px_20px_-10px_var(--accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {step === "submitting" ? "Subscribing…" : "Subscribe for free →"}
      </button>

      <p className="text-center text-xs text-ink-soft">
        Free forever. Unsubscribe any time. No spam, ever.
      </p>
    </form>
  );
}
