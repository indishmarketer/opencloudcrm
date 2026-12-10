"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useConfirm } from "@/components/ConfirmDialog";
import ConsoleModal from "@/components/ConsoleModal";
import BrandSelect from "@/components/BrandSelect";
import { formatDay } from "@/lib/formatDate";

type LinkRow = {
  id: number;
  slug: string;
  destination_url: string;
  label: string;
  active: boolean;
  created_by: string | null;
  created_at: string;
  total_clicks: number;
  clicks_28d: number;
  conversions: number;
  last_clicked_at: string | null;
};

type LinkAnalytics = {
  total_clicks: number;
  clicks_28d: number;
  by_country: { code: string; country: string; clicks: number }[];
  by_source: { source: string; clicks: number }[];
  by_day: { day: string; clicks: number }[];
  conversions: { id: number; amount: string | null; currency: string; note: string; occurred_at: string; created_by: string | null }[];
};

type GlobalAnalytics = {
  total_clicks: number;
  clicks_28d: number;
  by_country: { code: string; country: string; clicks: number }[];
  by_source: { source: string; clicks: number }[];
  top_links: { id: number; slug: string; label: string; clicks_28d: number; total_clicks: number }[];
};

const inputClass = "w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink";
const primaryBtn = "rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-80 disabled:opacity-50";
const PALETTE = ["#7c3aed", "#2563eb", "#059669", "#d97706", "#dc2626", "#0891b2", "#db2777", "#65a30d", "#9333ea", "#0d9488"];

function originBase(fallback: string): string {
  if (typeof window !== "undefined" && window.location?.origin) return window.location.origin;
  return fallback.replace(/\/$/, "");
}

/** The API returns only days that had clicks. Expand to a continuous 28-day
 * axis (zero-fill) so the chart reads as a real daily timeline, not a few
 * floating bars. */
function last28Days(byDay: { day: string; clicks: number }[]): { day: string; clicks: number }[] {
  const map = new Map(byDay.map((d) => [d.day, d.clicks]));
  const today = new Date();
  const out: { day: string; clicks: number }[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ day: key, clicks: map.get(key) ?? 0 });
  }
  return out;
}

function prettyDay(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/* ---- icons (icon-only buttons carry an aria-label/title) ---------------- */
function IconChart() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M4 20V10M10 20V4M16 20v-6M22 20H2" strokeLinecap="round" /></svg>;
}
function IconEdit() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M4 20h4L18 10l-4-4L4 16v4zM13.5 6.5l4 4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconTrash() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconCopy() {
  return <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M9 9h10v10H9zM5 15V5h10" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function iconBtn(extra = "") {
  return `grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-ink hover:text-ink ${extra}`;
}

export default function ConsoleLinks({ siteUrl }: { siteUrl: string }) {
  const { confirm, dialog } = useConfirm();
  const router = useRouter();
  const sp = useSearchParams();
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [base, setBase] = useState(siteUrl.replace(/\/$/, ""));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<LinkRow | null>(null);

  // Tab and the analytics link filter live in the URL, so the browser Back
  // button steps back through them (open a link's analytics -> Back returns
  // to the Links list) instead of leaving the page entirely.
  const tab: "links" | "analytics" = sp.get("tab") === "analytics" ? "analytics" : "links";
  const focusLink = sp.get("link") || "all";

  const go = useCallback((next: { tab?: "links" | "analytics"; link?: string }, push = true) => {
    const params = new URLSearchParams(sp.toString());
    if (next.tab !== undefined) params.set("tab", next.tab);
    if (next.link !== undefined) {
      if (next.link === "all") params.delete("link");
      else params.set("link", next.link);
    }
    const qs = params.toString();
    const url = qs ? `/console/links?${qs}` : "/console/links";
    if (push) router.push(url); else router.replace(url);
  }, [router, sp]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the real origin is only knowable client-side post-mount; computing it during render would mismatch SSR
    setBase(originBase(siteUrl));
  }, [siteUrl]);

  const load = useCallback(async () => {
    const res = await fetch("/api/console/links");
    if (!res.ok) { setError("Could not load links."); return; }
    const data = await res.json();
    setLinks(data.links as LinkRow[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() sets the resulting state itself once the fetch resolves; this just kicks it off
    load();
  }, [load]);

  return (
    <div>
      {dialog}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <div className="flex gap-1 text-sm" role="tablist">
          {(["links", "analytics"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => go({ tab: t, link: "all" })}
              className={`-mb-px border-b-2 px-4 py-2 font-medium transition-colors ${tab === t ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
            >
              {t === "links" ? "Links" : "Analytics"}
            </button>
          ))}
        </div>
        <button onClick={() => setCreating(true)} className={`mb-1.5 ${primaryBtn}`}>+ Create short link</button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6">
        {tab === "links" ? (
          <LinksTab
            links={links}
            base={base}
            onCreate={() => setCreating(true)}
            onEdit={(l) => setEditing(l)}
            onAnalytics={(id) => go({ tab: "analytics", link: String(id) })}
            onChanged={load}
            confirm={confirm}
          />
        ) : (
          <AnalyticsTab
            links={links}
            base={base}
            focusLink={focusLink}
            onFilter={(v) => go({ link: v }, false)}
            onOpenLink={(id) => go({ link: String(id) })}
            confirm={confirm}
          />
        )}
      </div>

      {creating && (
        <LinkFormModal
          base={base}
          onClose={() => setCreating(false)}
          onSaved={() => { setCreating(false); go({ tab: "links", link: "all" }, false); load(); }}
        />
      )}
      {editing && (
        <LinkFormModal
          base={base}
          link={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

/* ---- Links tab ---------------------------------------------------------- */
const PAGE_SIZES = [10, 25, 50];

function LinksTab({ links, base, onCreate, onEdit, onAnalytics, onChanged, confirm }: {
  links: LinkRow[] | null;
  base: string;
  onCreate: () => void;
  onEdit: (l: LinkRow) => void;
  onAnalytics: (id: number) => void;
  onChanged: () => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  if (links === null) return <p className="text-sm text-ink-soft">Loading...</p>;
  if (links.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-paper p-10 text-center shadow-sm">
        <p className="text-sm text-ink-soft">No short links yet.</p>
        <button onClick={onCreate} className={`mt-4 ${primaryBtn}`}>+ Create your first short link</button>
      </div>
    );
  }

  const needle = q.trim().toLowerCase();
  const filtered = needle
    ? links.filter((l) =>
        l.label.toLowerCase().includes(needle) ||
        l.slug.toLowerCase().includes(needle) ||
        l.destination_url.toLowerCase().includes(needle))
    : links;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  return (
    <div>
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setPage(0); }}
        placeholder="Search by name, short link or destination…"
        className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink sm:w-80"
      />

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper shadow-sm">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-paper-soft/60 text-left text-xs uppercase tracking-wide text-ink-soft">
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Short link</th>
              <th className="px-4 py-2.5 font-medium">Clicks</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-ink-soft">No links match “{q}”.</td></tr>
            ) : rows.map((link) => (
              <LinkRowView key={link.id} link={link} base={base} onEdit={onEdit} onAnalytics={onAnalytics} onChanged={onChanged} confirm={confirm} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-ink-soft">
        <div className="flex items-center gap-2 text-xs">
          <BrandSelect
            value={String(pageSize)}
            onChange={(v) => { setPageSize(Number(v)); setPage(0); }}
            options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
            compact
          />
          <span>per page · {filtered.length === 0 ? "0" : `${currentPage * pageSize + 1} to ${Math.min((currentPage + 1) * pageSize, filtered.length)}`} of {filtered.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPage(0)} disabled={currentPage === 0} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-40">First</button>
          <button onClick={() => setPage(currentPage - 1)} disabled={currentPage === 0} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-40">Previous</button>
          <span className="text-xs">Page {currentPage + 1} of {pageCount}</span>
          <button onClick={() => setPage(currentPage + 1)} disabled={currentPage >= pageCount - 1} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-40">Next</button>
          <button onClick={() => setPage(pageCount - 1)} disabled={currentPage >= pageCount - 1} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-40">Last</button>
        </div>
      </div>
    </div>
  );
}

function LinkRowView({ link, base, onEdit, onAnalytics, onChanged, confirm }: {
  link: LinkRow;
  base: string;
  onEdit: (l: LinkRow) => void;
  onAnalytics: (id: number) => void;
  onChanged: () => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [copied, setCopied] = useState(false);
  const shortUrl = `${base}/${link.slug}`;
  const shortDisplay = `${base.replace(/^https?:\/\//, "")}/${link.slug}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked */ }
  }

  async function remove() {
    const ok = await confirm({ message: `Delete "${link.label || `/${link.slug}`}"? Its click history is deleted too and the slug becomes free again.`, confirmLabel: "Delete" });
    if (!ok) return;
    await fetch(`/api/console/links/${link.id}`, { method: "DELETE" });
    onChanged();
  }

  return (
    <tr className="border-b border-line align-middle last:border-0">
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-ink">{link.label || <span className="text-ink-soft">(no name)</span>}</span>
          {link.active ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink/10 px-2 py-0.5 text-xs font-medium text-ink-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-ink-soft/60" /> Inactive
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5">
          <a href={shortUrl} target="_blank" rel="noreferrer" className="truncate text-ink hover:underline">{shortDisplay}</a>
          <button onClick={copy} title="Copy short link" aria-label="Copy short link" className="grid h-6 w-6 shrink-0 place-items-center rounded text-ink-soft hover:text-ink">
            <IconCopy />
          </button>
          {copied && <span className="text-xs text-emerald-600">Copied</span>}
        </div>
        <div className="mt-0.5 max-w-sm truncate text-xs text-ink-soft">{link.destination_url}</div>
      </td>
      <td className="px-4 py-3 tabular-nums">
        <span className="font-semibold">{link.total_clicks}</span>
        <span className="ml-1 text-xs text-ink-soft">({link.clicks_28d} in 28d)</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-2">
          <button onClick={() => onAnalytics(link.id)} title="Analytics" aria-label={`Analytics for ${link.label || link.slug}`} className={iconBtn()}><IconChart /></button>
          <button onClick={() => onEdit(link)} title="Edit" aria-label={`Edit ${link.label || link.slug}`} className={iconBtn()}><IconEdit /></button>
          <button onClick={remove} title="Delete" aria-label={`Delete ${link.label || link.slug}`} className={iconBtn("hover:border-red-600! hover:text-red-600!")}><IconTrash /></button>
        </div>
      </td>
    </tr>
  );
}

/* ---- Create / edit modal ------------------------------------------------ */
function LinkFormModal({ base, link, onClose, onSaved }: { base: string; link?: LinkRow; onClose: () => void; onSaved: () => void }) {
  const editing = !!link;
  const [slug, setSlug] = useState(link?.slug ?? "");
  const [label, setLabel] = useState(link?.label ?? "");
  const [destination, setDestination] = useState(link?.destination_url ?? "");
  const [active, setActive] = useState(link?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch(editing ? `/api/console/links/${link!.id}` : "/api/console/links", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, label, destination_url: destination, active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not save the link."); return; }
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConsoleModal title={editing ? "Edit short link" : "Create short link"} onClose={onClose} size="md">
      <div className="space-y-4">
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Name (label, private)</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Higgsfield affiliate, YouTube promo video, ..." className={`mt-1 ${inputClass}`} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Short link</span>
          <div className="mt-1 flex items-center rounded-lg border border-line bg-paper-soft text-sm">
            <span className="shrink-0 px-3 py-2 text-ink-soft">{base.replace(/^https?:\/\//, "")}/</span>
            <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="higgsfield" className="w-full rounded-r-lg bg-paper px-2 py-2 outline-none" autoCapitalize="none" spellCheck={false} />
          </div>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Destination URL</span>
          <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="https://any-external-site.com/page?ref=yourcode" className={`mt-1 ${inputClass}`} spellCheck={false} />
          <span className="mt-1 block text-xs text-ink-soft">Any external URL: an affiliate link, a YouTube video, anything. The full address after the <code className="rounded bg-ink/5 px-1">?</code> is kept intact.</span>
        </label>
        <div className="rounded-lg border border-line bg-paper-soft/60 px-3 py-2 text-xs text-ink-soft">
          <strong className="font-medium text-ink">Tracking the source:</strong> most sites (Medium, Instagram, apps) hide where a click came from, so it shows as “Direct”. To record it for sure, add <code className="rounded bg-ink/5 px-1">?s=medium</code> to the end when you share the link{slug ? <> (e.g. <code className="rounded bg-ink/5 px-1">{base.replace(/^https?:\/\//, "")}/{slug}?s=medium</code>)</> : null}.
        </div>
        {editing && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded border-line" />
            <span>Active (redirecting)</span>
          </label>
        )}
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-2 pt-1">
          <button onClick={save} disabled={busy || !slug || !destination} className={primaryBtn}>
            {busy ? "Saving..." : editing ? "Save changes" : "Create link"}
          </button>
          <button onClick={onClose} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-ink">Cancel</button>
        </div>
      </div>
    </ConsoleModal>
  );
}

/* ---- Analytics tab ------------------------------------------------------ */
function AnalyticsTab({ links, base, focusLink, onFilter, onOpenLink, confirm }: {
  links: LinkRow[] | null;
  base: string;
  focusLink: string;
  onFilter: (v: string) => void;
  onOpenLink: (id: number) => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const options = [
    { value: "all", label: "All links (overview)" },
    ...(links ?? []).map((l) => ({ value: String(l.id), label: l.label ? `${l.label} (/${l.slug})` : `/${l.slug}` })),
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-ink-soft">Showing</span>
        <BrandSelect value={focusLink} onChange={onFilter} options={options} className="min-w-[16rem]" searchable />
      </div>
      <div className="mt-5">
        {focusLink === "all"
          ? <GlobalAnalyticsView onOpenLink={onOpenLink} />
          : <LinkAnalyticsView linkId={Number(focusLink)} base={base} confirm={confirm} />}
      </div>
    </div>
  );
}

function GlobalAnalyticsView({ onOpenLink }: { onOpenLink: (id: number) => void }) {
  const [data, setData] = useState<GlobalAnalytics | null>(null);
  const load = useCallback(async () => {
    const res = await fetch("/api/console/links/analytics");
    if (res.ok) setData((await res.json()).analytics as GlobalAnalytics);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() sets state after the fetch resolves; this just kicks it off
    load();
  }, [load]);

  if (!data) return <p className="text-sm text-ink-soft">Loading...</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        <BigStat label="Clicks (28 days)" value={data.clicks_28d} />
        <BigStat label="Clicks (all time)" value={data.total_clicks} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Donut title="Clicks by country (28 days)" rows={data.by_country.map((c) => ({ label: c.country, value: c.clicks }))} />
        <Donut title="Clicks by source (28 days)" rows={data.by_source.map((s) => ({ label: s.source, value: s.clicks }))} />
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Top links (28 days)</p>
        {data.top_links.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">No links yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper shadow-sm">
            {data.top_links.map((l) => (
              <li key={l.id}>
                <button onClick={() => onOpenLink(l.id)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors hover:bg-paper-soft">
                  <span className="min-w-0">
                    <span className="font-medium text-ink">{l.label || `/${l.slug}`}</span>
                    <span className="ml-2 text-xs text-ink-soft">/{l.slug}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-semibold">{l.clicks_28d}</span>
                    <span className="ml-1 text-xs text-ink-soft">28d / {l.total_clicks} all</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function LinkAnalyticsView({ linkId, base, confirm }: {
  linkId: number;
  base: string;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [data, setData] = useState<LinkAnalytics | null>(null);
  const [shortUrl, setShortUrl] = useState<string>("");
  const load = useCallback(async () => {
    const res = await fetch(`/api/console/links/${linkId}`);
    if (!res.ok) return;
    const json = await res.json();
    setData(json.analytics as LinkAnalytics);
    setShortUrl(`${base}/${json.link.slug}`);
  }, [linkId, base]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() sets state after the fetch resolves; this just kicks it off
    load();
  }, [load]);

  if (!data) return <p className="text-sm text-ink-soft">Loading...</p>;
  const days = last28Days(data.by_day);
  const maxDay = Math.max(1, ...days.map((d) => d.clicks));

  return (
    <div className="space-y-6">
      {shortUrl && (
        <a href={shortUrl} target="_blank" rel="noreferrer" className="inline-block text-sm text-ink hover:underline">
          {shortUrl.replace(/^https?:\/\//, "")}
        </a>
      )}
      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        <BigStat label="Clicks (28 days)" value={data.clicks_28d} />
        <BigStat label="Clicks (all time)" value={data.total_clicks} />
      </div>

      <div className="rounded-2xl border border-line bg-paper p-5 shadow-sm">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Clicks per day</p>
          <span className="text-xs text-ink-soft">Last 28 days</span>
        </div>
        <div className="mt-3 flex h-28 items-end gap-1">
          {days.map((d) => (
            <div
              key={d.day}
              className={`flex-1 rounded-t transition-colors ${d.clicks > 0 ? "bg-gradient-to-t from-violet-600 to-violet-400 hover:from-violet-700 hover:to-violet-500" : "bg-ink/10"}`}
              style={{ height: `${Math.max(d.clicks > 0 ? 8 : 3, (d.clicks / maxDay) * 100)}%` }}
              title={`${prettyDay(d.day)}: ${d.clicks} click${d.clicks === 1 ? "" : "s"}`}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink-soft">
          <span>{prettyDay(days[0].day)}</span>
          <span>Today</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Donut title="By country (28 days)" rows={data.by_country.map((c) => ({ label: c.country, value: c.clicks }))} />
        <Donut title="By source (28 days)" rows={data.by_source.map((s) => ({ label: s.source, value: s.clicks }))} />
      </div>

      <LinkConversions linkId={linkId} rows={data.conversions} onChanged={load} confirm={confirm} />
    </div>
  );
}

/* ---- shared pieces ------------------------------------------------------ */
function BigStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-line bg-paper px-4 py-3.5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">{label}</p>
      <p className="mt-1.5 text-3xl font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function Donut({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const top = rows.slice(0, PALETTE.length);
  const rest = rows.slice(PALETTE.length);
  const restTotal = rest.reduce((s, r) => s + r.value, 0);
  const slices = restTotal > 0 ? [...top, { label: "Other", value: restTotal }] : top;

  const R = 56, C = 2 * Math.PI * R;
  // Precompute each slice's dash length and start offset (a prefix sum) so
  // the render below stays pure, with no mutation of an outer variable.
  const dashes = slices.map((s) => (total ? s.value / total : 0) * C);
  const arcs = slices.map((s, i) => ({
    label: s.label,
    value: s.value,
    frac: total ? s.value / total : 0,
    dash: dashes[i],
    offset: dashes.slice(0, i).reduce((a, b) => a + b, 0),
    color: PALETTE[i % PALETTE.length],
  }));

  return (
    <div className="rounded-2xl border border-line bg-paper p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">{title}</p>
      {total === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">No data in the last 28 days yet.</p>
      ) : (
        <div className="mt-3 flex items-center gap-5">
          <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0 -rotate-90">
            <circle cx="70" cy="70" r={R} fill="none" stroke="currentColor" className="text-ink/5" strokeWidth="18" />
            {arcs.map((a) => (
              <circle
                key={a.label}
                cx="70" cy="70" r={R} fill="none"
                stroke={a.color}
                strokeWidth="18"
                strokeDasharray={`${a.dash} ${C - a.dash}`}
                strokeDashoffset={-a.offset}
              >
                <title>{`${a.label}: ${a.value} (${Math.round(a.frac * 100)}%)`}</title>
              </circle>
            ))}
          </svg>
          <ul className="min-w-0 flex-1 space-y-1 text-sm">
            {slices.map((s, i) => (
              <li key={s.label} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="shrink-0 tabular-nums text-ink-soft">{s.value} ({Math.round((s.value / total) * 100)}%)</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function LinkConversions({ linkId, rows, onChanged, confirm }: {
  linkId: number;
  rows: LinkAnalytics["conversions"];
  onChanged: () => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      const res = await fetch(`/api/console/links/${linkId}/conversions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amount || null, currency, note }),
      });
      if (res.ok) { setAmount(""); setNote(""); onChanged(); }
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    const ok = await confirm({ message: "Remove this logged sale?", confirmLabel: "Remove" });
    if (!ok) return;
    await fetch(`/api/console/links/${linkId}/conversions?conversionId=${id}`, { method: "DELETE" });
    onChanged();
  }

  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Sales / conversions (logged by hand)</p>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="text-[11px] text-ink-soft">Amount</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="49" className="mt-1 w-24 rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink" />
        </label>
        <label className="block">
          <span className="text-[11px] text-ink-soft">Currency</span>
          <input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} className="mt-1 w-20 rounded-lg border border-line bg-paper px-3 py-2 text-sm uppercase outline-none focus:border-ink" />
        </label>
        <label className="block flex-1">
          <span className="text-[11px] text-ink-soft">Note (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Higgsfield Pro annual" className="mt-1 w-full min-w-[12rem] rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink" />
        </label>
        <button onClick={add} disabled={busy} className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-80 disabled:opacity-50">
          {busy ? "Saving..." : "Log sale"}
        </button>
      </div>
      {rows.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {rows.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-paper-soft px-3 py-1.5 text-sm">
              <span className="truncate">
                {c.amount != null ? <strong className="tabular-nums">{c.currency} {c.amount}</strong> : <span className="text-ink-soft">(no amount)</span>}
                {c.note && <span className="text-ink-soft"> &middot; {c.note}</span>}
                <span className="text-ink-soft"> &middot; {formatDay(c.occurred_at)}</span>
              </span>
              <button onClick={() => remove(c.id)} className="shrink-0 text-xs text-red-600 hover:underline">Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
