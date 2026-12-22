"use client";

import { useEffect, useRef, useState } from "react";
import SafeImage from "@/components/SafeImage";
import { useConfirm } from "@/components/ConfirmDialog";
import { EDITABLE_FIELDS, PRICING_OPTIONS, STATUS_LABELS, type QuickDetailRow } from "@/lib/directoryFields";

type Category = { id: number; name: string };

export type ReviewTool = {
  id: number;
  name: string;
  tagline: string | null;
  description: string | null;
  category_name: string;
  pricing_type: string;
  pricing_summary?: string | null;
  rating?: number | null;
  highlights?: string[];
  who_its_for?: string[];
  limitations?: string[];
  quick_details?: QuickDetailRow[];
  website_url: string;
  badge_page_url?: string | null;
  backlink_verified_at?: string | null;
  backlink_checked_at?: string | null;
  backlink_error?: string | null;
  logo_url: string | null;
  screenshots: string[];
  screenshot_alts?: Record<string, string>;
  subcategory?: string | null;
  status: string;
  review_note: string | null;
  submitted_by_email: string | null;
  is_guest_submission?: boolean;
  listing_tier?: "free" | "paid";
  paid_at?: string | null;
};

type EditRequest = {
  id: number;
  tool_id: number;
  name: string;
  user_email: string;
  message: string | null;
  changes: Record<string, unknown>;
} & Record<string, unknown>;

const pricingLabel = (v: unknown) => PRICING_OPTIONS.find((o) => o.value === v)?.label || String(v ?? "");

const EMAIL_RESULT: Record<string, string> = {
  sent: "Email sent to the submitter.",
  skipped: "No direct email was sent. Active workflows handle submission and publication messages.",
  already: "They were already emailed.",
};

/** Everything waiting on an admin: new and resubmitted tools, and edit
 * requests on live tools. Review decisions also emit workflow events. */
export default function ConsoleDirectoryReview({
  tools,
  categories,
  onChanged,
  onEdit,
}: {
  tools: ReviewTool[];
  categories: Category[];
  onChanged: () => void;
  onEdit: (id: number) => void;
}) {
  const { confirm, dialog } = useConfirm();
  const [edits, setEdits] = useState<EditRequest[]>([]);
  const [noteFor, setNoteFor] = useState<{ key: string; action: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [deleteOnReject, setDeleteOnReject] = useState<Record<string, boolean>>({});
  const [ratings, setRatings] = useState<Record<number, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const mountedRef = useRef(true);

  async function loadEdits() {
    const res = await fetch("/api/console/directory/edits");
    const body = await res.json().catch(() => ({}));
    if (mountedRef.current) setEdits(body.edits || []);
  }

  useEffect(() => {
    mountedRef.current = true;
    loadEdits();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const queue = tools.filter((t) => t.status === "pending");
  const waitingOnSubmitter = tools.filter((t) => t.status === "changes_requested");

  async function act(key: string, url: string, payload: Record<string, unknown>) {
    setBusy(key);
    setError("");
    setMessage("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Something went wrong.");
      setMessage(`Done. ${EMAIL_RESULT[body.email] || ""}`);
      setNoteFor(null);
      setNote("");
      onChanged();
      loadEdits();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy("");
    }
  }

  function noteBox(key: string, action: string, url: string, required: boolean, label: string) {
    if (noteFor?.key !== key || noteFor.action !== action) return null;
    const isToolReject = action === "reject" && key.startsWith("tool-");
    const shouldDeleteAssets = deleteOnReject[key] ?? isToolReject;
    return (
      <div className="mt-3">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder={
            action === "request_changes"
              ? "What should they change? For example: add 2 screenshots and a longer description."
              : isToolReject
              ? "Reason for declining (sent to the submitter, e.g. Affiliate landing page with no working product)."
              : "Reason (optional; kept in the review record)"
          }
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy === key || (required && !note.trim())}
            onClick={() =>
              act(key, url, {
                action,
                note,
                ...(isToolReject && shouldDeleteAssets ? { delete_assets: true } : {}),
              })
            }
            className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:opacity-80 disabled:opacity-50"
          >
            {busy === key ? "Saving..." : label}
          </button>
          {isToolReject && (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-soft">
              <input
                type="checkbox"
                checked={shouldDeleteAssets}
                onChange={(e) => setDeleteOnReject((prev) => ({ ...prev, [key]: e.target.checked }))}
              />
              Also delete logo &amp; screenshots from R2
            </label>
          )}
          <button type="button" onClick={() => setNoteFor(null)} className="text-xs text-ink-soft hover:text-ink">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  function showValue(field: string, value: unknown) {
    if (field === "category_id") return categories.find((c) => c.id === Number(value))?.name || "Unknown";
    if (field === "pricing_type") return pricingLabel(value);
    if (field === "screenshots") return `${Array.isArray(value) ? value.length : 0} screenshot(s)`;
    if (field === "quick_details" && Array.isArray(value)) {
      if (value.length === 0) return "(empty)";
      return (value as QuickDetailRow[]).map((r) => `${r.label}: ${r.value}`).join("\n");
    }
    if ((field === "highlights" || field === "who_its_for" || field === "limitations") && Array.isArray(value)) {
      if (value.length === 0) return "(empty)";
      return (value as string[]).map((line) => `• ${line}`).join("\n");
    }
    return value ? String(value) : "(empty)";
  }

  if (queue.length === 0 && edits.length === 0 && waitingOnSubmitter.length === 0) return null;

  return (
    <div className="mb-8 rounded-2xl border border-ink p-6">
      <p className="font-display text-lg font-semibold">Needs review</p>
      <p className="mt-1 text-xs text-ink-soft">
        Approving, asking for changes, or declining emails the submitter. Tools you add yourself never send an email.
      </p>
      {message && <p className="mt-3 text-sm text-ink">{message}</p>}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-4 space-y-4">
        {queue.map((t) => {
          const key = `tool-${t.id}`;
          const url = `/api/console/directory/tools/${t.id}/review`;
          return (
            <div key={t.id} className="rounded-xl border border-line p-4">
              <div className="flex items-start gap-3">
                {t.logo_url ? (
                  <SafeImage src={t.logo_url} alt={`${t.name} logo`} width={40} height={40} className="h-10 w-10 shrink-0 rounded-md border border-line" />
                ) : (
                  <div className="h-10 w-10 shrink-0 rounded-md border border-line bg-paper-soft" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{t.name}</p>
                    <span className="text-xs text-ink-soft">
                      {t.category_name}
                      {t.subcategory ? ` / ${t.subcategory}` : ""} · {t.pricing_summary || pricingLabel(t.pricing_type)}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.listing_tier === "paid" ? "bg-amber-100 text-amber-800" : "bg-paper-soft text-ink-soft"}`}>
                      {t.listing_tier === "paid" ? "$5 No Badge" : "Free with Badge"}
                    </span>
                    {t.submitted_by_email && (
                      <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft">
                        {t.is_guest_submission ? "Guest" : "Account"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-soft">
                    {t.submitted_by_email ? `Submitted by ${t.submitted_by_email}` : "Added by an admin or the API"}
                    {t.review_note ? " · resubmitted after changes" : ""}
                  </p>
                  {t.paid_at && (
                    <p className="mt-1 text-xs font-medium text-ink">
                      $5 already paid. Refund it in Razorpay or PayPal if you decline this.
                    </p>
                  )}
                  <a href={t.website_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block truncate text-xs underline">
                    {t.website_url}
                  </a>
                  {t.listing_tier === "free" && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-ink-soft">
                        Badge check URL:{" "}
                        {t.badge_page_url ? (
                          <a href={t.badge_page_url} target="_blank" rel="noopener noreferrer nofollow" className="underline text-ink">
                            {t.badge_page_url}
                          </a>
                        ) : (
                          "homepage fallback"
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={busy === `badge-${t.id}`}
                        onClick={async () => {
                          setBusy(`badge-${t.id}`);
                          setMessage("");
                          setError("");
                          const res = await fetch(`/api/console/directory/tools/${t.id}/check-backlink`, { method: "POST" });
                          const body = await res.json().catch(() => ({}));
                          setBusy("");
                          if (!res.ok) setError(body.error || "Could not check badge.");
                          else if (body.found) setMessage(`Badge link found on ${body.checkedUrl}.`);
                          else setError(`No badge found on ${body.checkedUrl}. ${body.reason || ""}`);
                          onChanged();
                        }}
                        className="rounded border border-line px-2 py-0.5 text-[11px] font-medium hover:border-ink disabled:opacity-50"
                      >
                        {busy === `badge-${t.id}`
                          ? "Checking..."
                          : t.backlink_verified_at
                          ? "Badge verified ✓"
                          : t.backlink_checked_at
                          ? "Re-check badge"
                          : "Check badge"}
                      </button>
                    </div>
                  )}
                  {t.tagline && <p className="mt-2 text-sm">{t.tagline}</p>}
                  {t.description && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{t.description}</p>}
                  {((t.highlights && t.highlights.length > 0) ||
                    (t.who_its_for && t.who_its_for.length > 0) ||
                    (t.limitations && t.limitations.length > 0) ||
                    (t.quick_details && t.quick_details.length > 0)) && (
                    <div className="mt-3 grid gap-3 rounded-lg border border-line bg-paper-soft/50 p-3 text-xs sm:grid-cols-2">
                      {t.highlights && t.highlights.length > 0 && (
                        <div>
                          <p className="font-medium text-ink">What you can do</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-soft">
                            {t.highlights.map((line, idx) => (
                              <li key={idx}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {t.who_its_for && t.who_its_for.length > 0 && (
                        <div>
                          <p className="font-medium text-ink">Who it&apos;s for</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-soft">
                            {t.who_its_for.map((line, idx) => (
                              <li key={idx}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {t.limitations && t.limitations.length > 0 && (
                        <div>
                          <p className="font-medium text-ink">Limitations</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-soft">
                            {t.limitations.map((line, idx) => (
                              <li key={idx}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {t.quick_details && t.quick_details.length > 0 && (
                        <div>
                          <p className="font-medium text-ink">Quick details</p>
                          <dl className="mt-1 space-y-0.5 text-ink-soft">
                            {t.quick_details.map((row, idx) => (
                              <div key={idx} className="flex gap-1.5">
                                <dt className="font-medium text-ink">{row.label}:</dt>
                                <dd>{row.value}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      )}
                    </div>
                  )}
                  {t.review_note && (
                    <p className="mt-2 rounded-lg bg-paper-soft p-2 text-xs text-ink-soft">You asked: {t.review_note}</p>
                  )}
                  {t.screenshots.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {t.screenshots.map((s, i) => (
                        <div key={s} className="w-24">
                          <a href={s} target="_blank" rel="noopener noreferrer">
                            <SafeImage src={s} alt={t.screenshot_alts?.[s] || `${t.name} screenshot ${i + 1}`} width={96} height={64} className="h-16 w-24 rounded-md border border-line object-cover" />
                          </a>
                          {t.screenshot_alts?.[s] && (
                            <p className="mt-0.5 truncate text-[10px] text-ink-soft" title={t.screenshot_alts[s]}>
                              {t.screenshot_alts[s]}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-ink-soft">
                  <span>Rating</span>
                  <input
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    placeholder="4.5"
                    value={ratings[t.id] ?? (t.rating != null ? String(t.rating) : "")}
                    onChange={(e) => setRatings((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    className="w-12 bg-transparent font-medium text-ink outline-none"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy === key}
                  onClick={() => {
                    const rawRating = (ratings[t.id] ?? (t.rating != null ? String(t.rating) : "")).trim();
                    const parsedRating = rawRating === "" ? undefined : Number(rawRating);
                    act(key, url, {
                      action: "approve",
                      ...(parsedRating !== undefined && Number.isFinite(parsedRating) ? { rating: parsedRating } : {}),
                    });
                  }}
                  className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:opacity-80 disabled:opacity-50"
                >
                  {busy === key && !noteFor ? "Approving..." : t.listing_tier === "paid" && !t.paid_at ? "Approve (Awaiting $5 Payment)" : "Approve and publish"}
                </button>
                {t.listing_tier === "paid" && !t.paid_at && (
                  <button
                    type="button"
                    disabled={busy === key}
                    onClick={() => {
                      const rawRating = (ratings[t.id] ?? (t.rating != null ? String(t.rating) : "")).trim();
                      const parsedRating = rawRating === "" ? undefined : Number(rawRating);
                      act(key, url, {
                        action: "waive_fee_and_publish",
                        ...(parsedRating !== undefined && Number.isFinite(parsedRating) ? { rating: parsedRating } : {}),
                      });
                    }}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-50"
                  >
                    Waive fee &amp; publish
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNoteFor({ key, action: "request_changes" });
                    setNote("");
                  }}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:border-ink"
                >
                  Request changes
                </button>
                <button type="button" onClick={() => onEdit(t.id)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:border-ink">
                  Edit it myself
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteFor({ key, action: "reject" });
                    setNote("");
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-amber-700 hover:underline"
                >
                  Decline with reason
                </button>
                <button
                  type="button"
                  disabled={busy === key}
                  onClick={async () => {
                    const ok = await confirm({
                      message: `Permanently delete "${t.name}" and remove its uploaded logo & screenshots from Cloudflare R2?`,
                    });
                    if (!ok) return;
                    setBusy(key);
                    setError("");
                    setMessage("");
                    try {
                      const res = await fetch(`/api/console/directory/tools/${t.id}`, { method: "DELETE" });
                      const body = await res.json().catch(() => ({}));
                      if (!res.ok) throw new Error(body.error || "Could not delete listing.");
                      setMessage(`Deleted ${t.name} and cleaned up R2 media.`);
                      onChanged();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not delete listing.");
                    } finally {
                      setBusy("");
                    }
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
              {noteBox(key, "request_changes", url, true, "Send change request")}
              {noteBox(key, "reject", url, true, "Decline & email submitter")}
            </div>
          );
        })}

        {edits.map((e) => {
          const key = `edit-${e.id}`;
          const url = `/api/console/directory/edits/${e.id}`;
          return (
            <div key={e.id} className="rounded-xl border border-line p-4">
              <p className="text-sm font-medium">
                Edit request: {e.name} <span className="text-xs font-normal text-ink-soft">from {e.user_email}</span>
              </p>
              {e.message && <p className="mt-1 text-xs text-ink-soft">&ldquo;{e.message}&rdquo;</p>}
              <div className="mt-3 space-y-2">
                {Object.entries(e.changes).map(([field, value]) => (
                  <div key={field} className="text-xs">
                    <p className="font-medium">{EDITABLE_FIELDS[field] || field}</p>
                    <p className="text-ink-soft line-through">{showValue(field, e[field])}</p>
                    <p className="whitespace-pre-line">{showValue(field, value)}</p>
                    {field === "screenshots" && Array.isArray(value) && (
                      <div className="mt-1 flex flex-wrap gap-2">
                        {(value as string[]).map((s, i) => (
                          <a key={s} href={s} target="_blank" rel="noopener noreferrer">
                            <SafeImage src={s} alt={`${e.name} proposed screenshot ${i + 1}`} width={96} height={64} className="h-16 w-24 rounded-md border border-line object-cover" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy === key}
                  onClick={() => act(key, url, { action: "approve" })}
                  className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:opacity-80 disabled:opacity-50"
                >
                  Approve changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteFor({ key, action: "reject" });
                    setNote("");
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 hover:underline"
                >
                  Decline
                </button>
              </div>
              {noteBox(key, "reject", url, false, "Decline and email them")}
            </div>
          );
        })}

        {waitingOnSubmitter.length > 0 && (
          <div className="text-xs text-ink-soft">
            <p className="font-medium text-ink">{STATUS_LABELS.changes_requested}, waiting on the submitter:</p>
            <ul className="mt-1 space-y-1">
              {waitingOnSubmitter.map((t) => (
                <li key={t.id}>
                  {t.name} ({t.submitted_by_email || "admin"}): {t.review_note}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {dialog}
    </div>
  );
}
