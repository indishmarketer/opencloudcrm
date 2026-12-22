"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useConfirm } from "@/components/ConfirmDialog";

type QuestionRow = {
  id: number;
  tool_id: number;
  tool_name: string;
  tool_slug: string;
  category_slug: string;
  asker_name: string;
  asker_email: string;
  question: string;
  answer: string | null;
  status: "pending" | "answered" | "dismissed";
  answered_at: string | null;
  created_at: string;
};

export default function ConsoleDirectoryQuestions() {
  const [rows, setRows] = useState<QuestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const { confirm, dialog } = useConfirm();

  function applyQuestions(list: QuestionRow[]) {
    setRows(list);
    setDrafts(Object.fromEntries(list.map((q) => [q.id, q.answer || ""])));
  }

  async function reload() {
    const res = await fetch("/api/console/directory/questions");
    const data = await res.json().catch(() => ({}));
    applyQuestions((data.questions || []) as QuestionRow[]);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/console/directory/questions")
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (!active) return;
        applyQuestions((data.questions || []) as QuestionRow[]);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveAnswer(q: QuestionRow, status: "answered" | "dismissed") {
    setBusyId(q.id);
    setMessage("");
    try {
      const res = await fetch(`/api/console/directory/questions/${q.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, answer: drafts[q.id] || "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || "Could not save response.");
        return;
      }
      setMessage(status === "answered" ? `Answered and emailed ${q.asker_email}.` : "Question dismissed.");
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(q: QuestionRow) {
    const ok = await confirm({ message: `Delete this question from ${q.asker_name}?`, confirmLabel: "Delete" });
    if (!ok) return;
    setBusyId(q.id);
    try {
      await fetch(`/api/console/directory/questions/${q.id}`, { method: "DELETE" });
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-sm text-ink-soft">Loading questions...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-soft">
          Questions submitted from &ldquo;Ask a Question&rdquo; on public tool pages. Answering emails the asker and publishes the Q&amp;A on the listing.
        </p>
        <span className="text-xs text-ink-soft">{rows.filter((r) => r.status === "pending").length} pending</span>
      </div>

      {message && <p className="text-sm text-ink">{message}</p>}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-ink-soft">
          No visitor questions yet.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((q) => (
            <div key={q.id} className="rounded-2xl border border-line bg-paper p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/tools/${q.category_slug}/${q.tool_slug}`}
                      target="_blank"
                      className="font-medium text-ink hover:underline"
                    >
                      {q.tool_name}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        q.status === "answered"
                          ? "bg-emerald-100 text-emerald-700"
                          : q.status === "pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-paper-soft text-ink-soft"
                      }`}
                    >
                      {q.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    From {q.asker_name} ({q.asker_email}) · {new Date(q.created_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(q)}
                  disabled={busyId === q.id}
                  className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                >
                  Delete
                </button>
              </div>

              <p className="mt-3 rounded-xl bg-paper-soft/70 px-3 py-2 text-sm text-ink">{q.question}</p>

              <div className="mt-3 space-y-2">
                <textarea
                  rows={2}
                  value={drafts[q.id] ?? ""}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Write your answer..."
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => saveAnswer(q, "answered")}
                    disabled={busyId === q.id || !(drafts[q.id] || "").trim()}
                    className="rounded-lg bg-ink px-3.5 py-1.5 text-xs font-medium text-paper transition-opacity hover:opacity-85 disabled:opacity-50"
                  >
                    {busyId === q.id ? "Saving..." : q.status === "answered" ? "Update answer" : "Answer & email"}
                  </button>
                  {q.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => saveAnswer(q, "dismissed")}
                      disabled={busyId === q.id}
                      className="rounded-lg border border-line px-3.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {dialog}
    </div>
  );
}
