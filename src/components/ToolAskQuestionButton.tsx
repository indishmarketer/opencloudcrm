"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Turnstile from "@/components/Turnstile";
import UpdatesOptIn from "@/components/UpdatesOptIn";

export default function ToolAskQuestionButton({
  toolSlug,
  toolName,
}: {
  toolSlug: string;
  toolName: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [question, setQuestion] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [updatesOptIn, setUpdatesOptIn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const handleToken = useCallback((token: string) => setTurnstileToken(token), []);

  useEffect(() => {
    if (!open) return;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.name) setName((prev) => prev || d.user.name);
        if (d?.user?.email) setEmail((prev) => prev || d.user.email);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/directory/tools/${toolSlug}/question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, question, turnstileToken, updatesOptIn }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data.error || "Could not send your question.");
        return;
      }
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setSent(false); setErr(""); setOpen(true); }}
        className="w-full rounded-xl border border-paper/25 bg-transparent px-4 py-2.5 text-center text-sm font-medium text-paper transition-colors hover:bg-paper/10"
      >
        Ask a Question
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ask-question-title"
        >
          <div className="relative w-full max-w-md rounded-3xl border border-line bg-paper p-6 text-ink shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close modal"
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-line text-sm text-ink-soft hover:border-ink hover:text-ink"
            >
              ×
            </button>

            <h3 id="ask-question-title" className="pr-8 font-display text-xl font-semibold">
              Ask a question about {toolName}
            </h3>

            {sent ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm leading-6 text-ink-soft">
                  Thanks! Your question has been sent. We&apos;ll reply by email once it&apos;s reviewed.
                </p>
                <button
                  type="button"
                  onClick={() => { setOpen(false); setQuestion(""); }}
                  className="w-full rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-4 space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-ink-soft">Your name</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-ink-soft">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-ink-soft">Question</span>
                  <textarea
                    required
                    rows={4}
                    minLength={5}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={`What would you like to know about ${toolName}?`}
                    className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
                  />
                </label>
                <UpdatesOptIn checked={updatesOptIn} onChange={setUpdatesOptIn} />
                <Turnstile onToken={handleToken} action="directory_question" />
                {err && <p className="text-xs text-red-600">{err}</p>}
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={busy || !turnstileToken}
                    className="flex-1 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {busy ? "Sending..." : "Send question"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-full border border-line px-4 py-2.5 text-sm font-medium text-ink-soft hover:border-ink hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
