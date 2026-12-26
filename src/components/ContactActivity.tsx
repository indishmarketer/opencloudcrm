"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import BrandSelect from "@/components/BrandSelect";

export type EmailRow = {
  id: number; subject: string; category: string | null; status: string; is_test: boolean;
  created_at: string; sent_at: string | null; delivered_at: string | null;
  first_opened_at: string | null; first_clicked_at: string | null; open_count: number; click_count: number;
};
export type WhatsAppRow = { id: number; direction: string; body: string | null; status: string | null; created_at: string };
export type TimelineRow = { id: string; kind: string; label: string; detail: string | null; at: string };
export type CourseRow = { enrollment_id: number; title: string; tier: string; total_lessons: number; completed_lessons: number; created_at: string };
export type PaymentRow = { id: number; course_title: string; amount: string | null; currency: string | null; method: string; status: string; created_at: string };
export type BookingRow = { id: string; title: string; detail: string; at: string };
export type SourceInfo = { utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; landing_page: string | null; referrer: string | null; at: string } | null;
/** Website visits and lessons from contactJourney (src/lib/analyticsReports.ts). */
export type VisitRow = { id: string; at: string; title: string; detail: string | null; sessionId?: string };
export type JourneySummary = {
  firstVisit: { at: string; channel: string; source: string | null; landingPath: string | null } | null;
  sessions: number; pageviews: number; engagedSeconds: number;
};

type Kind = "Website" | "Email" | "WhatsApp" | "Courses" | "Payments" | "Meetings" | "Form";
type Item = { id: string; kind: Kind; title: string; detail: string | null; at: string; href?: string; sessionId?: string };
type SessionDetail = {
  pageviews: { path: string; at: string; seconds: number; scroll: number }[];
  events: { at: string; type: string; target: string | null; label: string | null }[];
};

const KIND_DOT: Record<Kind, string> = {
  Website: "bg-ink", Email: "bg-sky-500", WhatsApp: "bg-emerald-500", Courses: "bg-violet-500",
  Payments: "bg-amber-500", Meetings: "bg-rose-500", Form: "bg-ink-soft",
};
const FILTERS = ["Everything", "Website", "Email", "WhatsApp", "Form", "Courses", "Payments", "Meetings"];
const PERIODS = ["Any time", "Today", "7 days", "30 days", "90 days"];
const FILTER_OPTIONS = FILTERS.map((f) => ({ value: f, label: f === "Form" ? "Forms and sign-ups" : f }));
const PERIOD_OPTIONS = PERIODS.map((p) => ({ value: p, label: p }));
const TZ = "Asia/Kolkata";
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TZ });
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function dur(sec: number) {
  const m = Math.floor(sec / 60);
  return m ? `${m}m ${sec % 60}s` : `${sec}s`;
}

/** Contact page: one customer journey. Website visits, emails, WhatsApp,
 * form and sign-up activity, courses, payments and meetings in one list,
 * grouped by day, newest first. */
export default function ContactActivity({ contactId, now, emails, whatsapp, whatsappCount, courses, payments, bookings, timeline, source, visits, journey }: {
  contactId: number;
  /** The database request time, so the date filters are anchored to
   * something fixed rather than being recomputed on every render. */
  now: string;
  emails: EmailRow[]; whatsapp: WhatsAppRow[]; whatsappCount: number;
  courses: CourseRow[]; payments: PaymentRow[]; bookings: BookingRow[]; timeline: TimelineRow[]; source: SourceInfo;
  visits: VisitRow[]; journey: JourneySummary;
}) {
  const [kind, setKind] = useState("Everything");
  const [period, setPeriod] = useState("Any time");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, SessionDetail | null>>({});

  const items = useMemo<Item[]>(() => [
    ...visits.map((v): Item => ({ id: v.id, kind: v.sessionId ? "Website" : "Courses", title: v.title, detail: v.detail, at: v.at, sessionId: v.sessionId })),
    ...emails.map((e): Item => ({
      id: `email-${e.id}`, kind: "Email", title: e.subject || "Email", at: e.sent_at || e.created_at,
      detail: [e.first_clicked_at ? `Clicked ${e.click_count}×` : e.first_opened_at ? `Opened ${e.open_count}×` : sentence(e.status), e.category, e.is_test ? "test" : null].filter(Boolean).join(" · "),
    })),
    ...whatsapp.map((m): Item => ({ id: `whatsapp-${m.id}`, kind: "WhatsApp", title: m.direction === "outbound" ? "WhatsApp sent" : "WhatsApp received", detail: m.body || "Media message", at: m.created_at, href: `/console/whatsapp/messages/c-${contactId}` })),
    ...courses.map((c): Item => ({ id: `course-${c.enrollment_id}`, kind: "Courses", title: `Got access to ${c.title}`, detail: `${c.tier} · ${c.completed_lessons} of ${c.total_lessons} lessons done`, at: c.created_at })),
    ...payments.map((p): Item => ({ id: `payment-${p.id}`, kind: "Payments", title: `Payment for ${p.course_title}`, detail: [p.amount != null ? `${p.currency || ""} ${p.amount}`.trim() : null, p.method, p.status].filter(Boolean).join(" · "), at: p.created_at })),
    ...bookings.map((b): Item => ({ id: b.id, kind: "Meetings", title: `Meeting: ${b.title}`, detail: sentence(b.detail), at: b.at })),
    ...timeline.map((t): Item => ({ id: t.id, kind: "Form", title: sentence(t.label), detail: t.detail, at: t.at })),
  ].filter((x) => Number.isFinite(new Date(x.at).getTime())).sort((a, b) => b.at.localeCompare(a.at)), [contactId, visits, emails, whatsapp, courses, payments, bookings, timeline]);

  const cutoff = period === "Any time" ? 0 : new Date(now).getTime() - ({ "Today": 86400000, "7 days": 7 * 86400000, "30 days": 30 * 86400000, "90 days": 90 * 86400000 }[period] || 0);
  const filtered = items.filter((x) => (kind === "Everything" || x.kind === kind) && new Date(x.at).getTime() >= cutoff);
  const pageSize = 25, pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);
  const days: { key: string; label: string; items: Item[] }[] = [];
  for (const item of visible) {
    const key = dayKey(item.at);
    if (days[days.length - 1]?.key !== key) days.push({ key, label: dayLabel(item.at), items: [] });
    days[days.length - 1].items.push(item);
  }

  async function toggle(sessionId: string) {
    if (open === sessionId) return setOpen(null);
    setOpen(sessionId);
    if (!(sessionId in detail)) {
      const d = await fetch(`/api/console/analytics/sessions/${sessionId}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      setDetail((prev) => ({ ...prev, [sessionId]: d }));
    }
  }

  const first = journey.firstVisit;
  const origin = first
    ? `First visit ${dayLabel(first.at)} from ${first.channel}${first.source ? ` (${first.source})` : ""}${first.landingPath ? `, landing on ${first.landingPath}` : ""}.`
    : source
      ? `First seen ${dayLabel(source.at)}${source.utm_source ? ` from ${source.utm_source}` : source.referrer ? ` from ${source.referrer}` : ""}${source.landing_page ? `, landing on ${source.landing_page}` : ""}.`
      : null;

  return <section className="rounded-2xl border border-line bg-paper p-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-lg font-semibold">Customer journey</h2>
        {origin && <p className="mt-1 text-sm text-ink-soft">{origin}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <BrandSelect value={kind} onChange={(val) => { setKind(val); setPage(1); }} options={FILTER_OPTIONS} className="min-w-[170px]" />
        <BrandSelect value={period} onChange={(val) => { setPeriod(val); setPage(1); }} options={PERIOD_OPTIONS} className="min-w-[120px]" />
      </div>
    </div>

    {journey.sessions > 0 && (
      <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-paper-soft p-3 text-center">
        <div><dt className="text-xs text-ink-soft">Visits</dt><dd className="text-base font-semibold tabular-nums">{journey.sessions}</dd></div>
        <div><dt className="text-xs text-ink-soft">Pages read</dt><dd className="text-base font-semibold tabular-nums">{journey.pageviews}</dd></div>
        <div><dt className="text-xs text-ink-soft">Time reading</dt><dd className="text-base font-semibold tabular-nums">{dur(journey.engagedSeconds)}</dd></div>
      </dl>
    )}

    <div className="mt-5">
      {!days.length && <p className="py-8 text-center text-sm text-ink-soft">{items.length ? "Nothing matches these filters." : "Nothing recorded yet."}</p>}
      {days.map((day) => (
        <div key={day.key} className="mb-5 last:mb-0">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">{day.label}</h3>
          <ol className="divide-y divide-line rounded-xl border border-line">
            {day.items.map((item) => {
              const expanded = !!item.sessionId && open === item.sessionId;
              const d = item.sessionId ? detail[item.sessionId] : undefined;
              return (
                <li key={item.id} className="px-3 py-2.5">
                  <div className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${KIND_DOT[item.kind]}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      {item.sessionId ? (
                        <button type="button" onClick={() => toggle(item.sessionId!)} aria-expanded={expanded} className="text-left text-sm font-medium hover:underline">{item.title}</button>
                      ) : (
                        <p className="text-sm font-medium">{item.title}</p>
                      )}
                      {item.detail && <p className="mt-0.5 truncate text-xs text-ink-soft" title={item.detail}>{item.detail}</p>}
                      {item.href && <Link href={item.href} className="mt-0.5 inline-block text-xs underline">Open conversation</Link>}
                    </div>
                    <time className="shrink-0 text-xs tabular-nums text-ink-soft">{timeOf(item.at)}</time>
                  </div>
                  {expanded && (
                    <div className="ml-5 mt-2 rounded-lg bg-paper-soft p-3 text-xs">
                      {d === undefined ? "Loading…" : d === null ? "Could not load this visit." : (
                        <ol className="space-y-1">
                          {[
                            ...d.pageviews.map((p) => ({ at: p.at, text: `${p.path} · read ${dur(p.seconds)} · scrolled ${p.scroll}%` })),
                            ...d.events.map((e) => ({ at: e.at, text: e.type === "identify" ? "Recognised as this contact" : `${sentence(e.type.replace(/_/g, " "))}: ${e.label || ""}${e.target ? ` → ${e.target}` : ""}` })),
                          ].sort((a, z) => a.at.localeCompare(z.at)).map((x, k) => (
                            <li key={k} className="flex gap-3">
                              <span className="w-16 shrink-0 text-ink-soft">{timeOf(x.at)}</span>
                              <span className="min-w-0 break-words">{x.text}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>

    {filtered.length > pageSize && <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-sm"><span className="text-xs text-ink-soft">Page {current} of {pages}{whatsappCount ? ` · ${whatsappCount} WhatsApp messages in all` : ""}</span><div className="flex gap-2"><button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)} className="rounded-full border border-line px-3 py-1.5 disabled:opacity-40">Newer</button><button type="button" disabled={current >= pages} onClick={() => setPage(current + 1)} className="rounded-full border border-line px-3 py-1.5 disabled:opacity-40">Older</button></div></div>}
  </section>;
}
