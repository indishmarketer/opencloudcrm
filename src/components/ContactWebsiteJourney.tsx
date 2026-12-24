"use client";

import { useEffect, useState } from "react";

type Journey = {
  firstTouch: { at: string; channel: string; source: string | null; landingPath: string | null } | null;
  totals: { sessions: number; pageviews: number; engagedSeconds: number };
  items: { at: string; kind: string; title: string; detail?: string | null; sessionId?: string }[];
};

type Detail = {
  pageviews: { path: string; at: string; seconds: number; scroll: number }[];
  events: { at: string; type: string; target: string | null; label: string | null }[];
};

const KIND_DOT: Record<string, string> = {
  visit: "bg-ink", email: "bg-ink-soft", email_open: "bg-sky-500", email_click: "bg-sky-700",
  enroll: "bg-emerald-600", lesson: "bg-emerald-400", payment: "bg-amber-500", activity: "bg-line",
};

function dur(sec: number) {
  const m = Math.floor(sec / 60);
  return m ? `${m}m ${sec % 60}s` : `${sec}s`;
}
const ist = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Contact page section: the full customer journey, from the first
 * anonymous website visit through emails, course and payment. */
export default function ContactWebsiteJourney({ contactId }: { contactId: number }) {
  const [data, setData] = useState<Journey | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, Detail>>({});
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetch(`/api/console/contacts/${contactId}/journey`).then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => setData(null));
  }, [contactId]);

  async function toggle(sessionId: string) {
    if (open === sessionId) return setOpen(null);
    setOpen(sessionId);
    if (!detail[sessionId]) {
      const d = await fetch(`/api/console/analytics/sessions/${sessionId}`).then((r) => r.json()).catch(() => null);
      if (d) setDetail((prev) => ({ ...prev, [sessionId]: d }));
    }
  }

  if (!data) return null;
  const items = showAll ? data.items : data.items.slice(0, 25);
  return (
    <section className="rounded-2xl border border-line bg-paper p-6">
      <h2 className="font-display text-lg font-semibold">Customer journey</h2>
      <p className="mt-1 text-sm text-ink-soft">
        {data.firstTouch
          ? <>First visit {ist(data.firstTouch.at)} from <strong>{data.firstTouch.channel}</strong>{data.firstTouch.source ? ` (${data.firstTouch.source})` : ""}, landing on {data.firstTouch.landingPath}. </>
          : "No website visits linked yet (tracking links visits when someone submits a form, signs in or clicks an email). "}
        {data.totals.sessions > 0 && <>{data.totals.sessions} visit{data.totals.sessions === 1 ? "" : "s"}, {data.totals.pageviews} pages, {dur(data.totals.engagedSeconds)} reading.</>}
      </p>
      {!items.length && <p className="mt-4 text-sm text-ink-soft">No activity yet.</p>}
      <ol className="mt-4 space-y-3">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${KIND_DOT[it.kind] || "bg-line"}`} />
            <div className="min-w-0 flex-1">
              {it.sessionId ? (
                <button type="button" onClick={() => toggle(it.sessionId!)} className="text-left font-medium hover:underline">{it.title}</button>
              ) : (
                <span className="font-medium">{it.title}</span>
              )}
              <span className="block text-xs text-ink-soft">{ist(it.at)}{it.detail ? ` · ${it.detail}` : ""}</span>
              {it.sessionId && open === it.sessionId && (
                <div className="mt-2 rounded-xl bg-paper-soft p-3 text-xs">
                  {!detail[it.sessionId] ? "Loading…" : (
                    <ol className="space-y-1">
                      {[
                        ...detail[it.sessionId].pageviews.map((p) => ({ at: p.at, text: `${p.path} · read ${dur(p.seconds)} · scrolled ${p.scroll}%` })),
                        ...detail[it.sessionId].events.map((e) => ({ at: e.at, text: e.type === "identify" ? "Became / recognised as a contact" : `${e.type.replace("_", " ")}: ${e.label || ""}${e.target ? ` → ${e.target}` : ""}` })),
                      ].sort((a, z) => a.at.localeCompare(z.at)).map((x, k) => (
                        <li key={k} className="flex gap-3">
                          <span className="w-16 shrink-0 text-ink-soft">{new Date(x.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}</span>
                          <span className="min-w-0 break-words">{x.text}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {data.items.length > 25 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-4 text-xs font-medium underline">{showAll ? "Show less" : `Show all ${data.items.length}`}</button>
      )}
    </section>
  );
}
