"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandSelect from "@/components/BrandSelect";
import { SENDER_ADDRESSES } from "@/lib/emailSenders";
import type { FormField } from "@/lib/formsShape";

type Submission = {
  id: number;
  field_values: Record<string, string>;
  page_url: string;
  created_at: string;
  contact_id: number | null;
};

type Reply = { id: number; admin_email: string; from_email: string; message: string; sent_at: string };

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const senderOptions: { value: string; label: string }[] = SENDER_ADDRESSES.map((s) => ({ value: s.value, label: s.label }));

/** One response, Gmail-style: who it's from, what they said, and a reply
 * box right below it -- not the list of every response (that's the table
 * one level up). Replying here is the one thing that used to need a whole
 * separate "Support" section; now it lives on the response itself, for
 * every form, not just the seeded Contact one. */
export default function ConsoleFormSubmissionThread({
  formId,
  formName,
  fields,
  target,
  submission,
  replies: initialReplies,
}: {
  formId: number;
  formName: string;
  fields: FormField[];
  target: { name: string; email: string };
  submission: Submission;
  replies: Reply[];
}) {
  const router = useRouter();
  const [replies, setReplies] = useState(initialReplies);
  const [fromEmail, setFromEmail] = useState(senderOptions[0]?.value || "");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function sendReply() {
    if (!draft.trim()) return;
    setSending(true);
    setError("");
    const res = await fetch(`/api/console/forms/${formId}/submissions/${submission.id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: draft, fromEmail }),
    }).catch(() => null);
    setSending(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => ({}))) ?? {};
      setError(body.error || "Failed to send reply.");
      return;
    }
    const data = await res.json();
    setReplies((prev) => [...prev, data.reply]);
    setDraft("");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href={`/console/forms/${formId}/submissions`}
        aria-label="Back to responses"
        title="Back to responses"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Responses
      </Link>

      <div>
        <h1 className="font-display text-xl font-semibold sm:text-2xl">{target.name || "Anonymous"}</h1>
        <p className="mt-0.5 text-sm text-ink-soft">
          {target.email || "No email on this response"} · {formName} · {formatTime(submission.created_at)}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-paper p-5">
        <dl className="space-y-3">
          {fields
            .filter((f) => !f.hidden)
            .map((f) => (
              <div key={f.key}>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{f.label || f.key}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-sm leading-6">{submission.field_values[f.key] || "—"}</dd>
              </div>
            ))}
        </dl>
        {submission.page_url && <p className="mt-4 break-all text-xs text-ink-soft">Submitted from {submission.page_url}</p>}
      </div>

      {replies.map((reply) => (
        <div key={reply.id} className="ml-6 rounded-2xl bg-paper-soft p-5">
          <p className="text-xs font-medium text-ink-soft">
            Sent from {reply.from_email} · by {reply.admin_email} · {formatTime(reply.sent_at)}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{reply.message}</p>
        </div>
      ))}

      <div className="space-y-3 rounded-2xl border border-line bg-paper p-5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-ink-soft" htmlFor="reply-from">
            Reply from
          </label>
          <BrandSelect compact value={fromEmail} onChange={setFromEmail} options={senderOptions} />
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={5}
          placeholder={target.email ? `Write your reply to ${target.name || target.email}…` : "This response has no email to reply to."}
          disabled={!target.email}
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink disabled:cursor-not-allowed disabled:opacity-60"
        />
        <p className="text-xs text-ink-soft">
          If they reply to your email, it lands in your own {fromEmail || "inbox"}, not here — this only shows what you send from it.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="button"
          onClick={sendReply}
          disabled={sending || !draft.trim() || !target.email}
          className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send reply"}
        </button>
      </div>
    </div>
  );
}
