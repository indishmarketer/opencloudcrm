"use client";

import { useEffect, useState, useCallback } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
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

type Analytics = {
  total_clicks: number;
  clicks_28d: number;
  by_country: { code: string; country: string; clicks: number }[];
  by_source: { source: string; clicks: number }[];
  by_day: { day: string; clicks: number }[];
  conversions: { id: number; amount: string | null; currency: string; note: string; occurred_at: string; created_by: string | null }[];
};

const inputClass = "w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink";
const primaryBtn = "rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-80 disabled:opacity-50";
const ghostBtn = "rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink";

function originBase(fallback: string): string {
  if (typeof window !== "undefined" && window.location?.origin) return window.location.origin;
  return fallback.replace(/\/$/, "");
}

export default function ConsoleLinks({ siteUrl }: { siteUrl: string }) {
  const { confirm, dialog } = useConfirm();
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [base, setBase] = useState(siteUrl.replace(/\/$/, ""));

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
    <div className="space-y-8">
      {dialog}
      <AddLinkForm base={base} onCreated={load} />

      {error && <p className="text-sm text-red-600">{error}</p>}

      {links === null ? (
        <p className="text-sm text-ink-soft">Loading...</p>
      ) : links.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-paper-soft p-6 text-sm text-ink-soft">
          No short links yet. Add your first one above.
        </p>
      ) : (
        <ul className="space-y-4">
          {links.map((link) => (
            <LinkCard key={link.id} link={link} base={base} onChanged={load} confirm={confirm} />
          ))}
        </ul>
      )}
    </div>
  );
}

function AddLinkForm({ base, onCreated }: { base: string; onCreated: () => void }) {
  const [slug, setSlug] = useState("");
  const [destination, setDestination] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch("/api/console/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, destination_url: destination, label }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not create the link."); return; }
      setSlug(""); setDestination(""); setLabel("");
      onCreated();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-paper p-5">
      <h2 className="text-sm font-semibold">Add a short link</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Short link</span>
          <div className="mt-1 flex items-center rounded-lg border border-line bg-paper-soft text-sm">
            <span className="shrink-0 px-3 py-2 text-ink-soft">{base.replace(/^https?:\/\//, "")}/</span>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="higgsfield"
              className="w-full rounded-r-lg bg-paper px-2 py-2 outline-none"
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Label (optional, private)</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Higgsfield affiliate" className={`mt-1 ${inputClass}`} />
        </label>
      </div>
      <label className="mt-4 block">
        <span className="text-xs font-medium text-ink-soft">Destination URL</span>
        <input
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="https://higgsfield.ai/?ref=yourcode"
          className={`mt-1 ${inputClass}`}
          spellCheck={false}
        />
        <span className="mt-1 block text-xs text-ink-soft">
          Paste the full affiliate link, including everything after the <code className="rounded bg-ink/5 px-1">?</code>. It is kept intact.
        </span>
      </label>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-4">
        <button type="submit" disabled={busy || !slug || !destination} className={primaryBtn}>
          {busy ? "Adding..." : "Add link"}
        </button>
      </div>
    </form>
  );
}

function LinkCard({ link, base, onChanged, confirm }: { link: LinkRow; base: string; onChanged: () => void; confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean> }) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shortUrl = `${base}/${link.slug}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked */ }
  }

  async function toggleActive() {
    await fetch(`/api/console/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !link.active }),
    });
    onChanged();
  }

  async function remove() {
    const ok = await confirm({ message: `Delete /${link.slug}? Its click history is deleted too and the slug becomes free again.`, confirmLabel: "Delete" });
    if (!ok) return;
    await fetch(`/api/console/links/${link.id}`, { method: "DELETE" });
    onChanged();
  }

  return (
    <li className="rounded-2xl border border-line bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <a href={shortUrl} target="_blank" rel="noreferrer" className="truncate font-medium text-ink hover:underline">
              /{link.slug}
            </a>
            <button onClick={copy} className={ghostBtn}>{copied ? "Copied" : "Copy"}</button>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${link.active ? "bg-emerald-100 text-emerald-700" : "bg-ink/10 text-ink-soft"}`}>
              {link.active ? "Active" : "Paused"}
            </span>
          </div>
          <a href={link.destination_url} target="_blank" rel="noreferrer" className="mt-1 block max-w-xl truncate text-xs text-ink-soft hover:underline">
            {link.destination_url}
          </a>
          {link.label && <p className="mt-1 text-xs text-ink-soft">{link.label}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button onClick={() => setOpen((v) => !v)} className={ghostBtn}>{open ? "Hide stats" : "Stats"}</button>
          <button onClick={() => setEditing((v) => !v)} className={ghostBtn}>Edit</button>
          <button onClick={toggleActive} className={ghostBtn}>{link.active ? "Pause" : "Activate"}</button>
          <button onClick={remove} className="rounded-full border border-red-600 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50">Delete</button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Clicks (28d)" value={link.clicks_28d} />
        <Stat label="Clicks (all time)" value={link.total_clicks} />
        <Stat label="Sales logged" value={link.conversions} />
        <Stat label="Last click" value={link.last_clicked_at ? formatDay(link.last_clicked_at) : "Never"} />
      </div>

      {editing && <EditLinkForm link={link} onDone={() => { setEditing(false); onChanged(); }} onCancel={() => setEditing(false)} />}
      {open && <LinkStats linkId={link.id} confirm={confirm} />}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line bg-paper-soft px-3 py-2">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function EditLinkForm({ link, onDone, onCancel }: { link: LinkRow; onDone: () => void; onCancel: () => void }) {
  const [slug, setSlug] = useState(link.slug);
  const [destination, setDestination] = useState(link.destination_url);
  const [label, setLabel] = useState(link.label);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/console/links/${link.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, destination_url: destination, label }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not save."); return; }
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-paper-soft p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Slug</span>
          <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} className={`mt-1 ${inputClass}`} spellCheck={false} autoCapitalize="none" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Label</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={`mt-1 ${inputClass}`} />
        </label>
      </div>
      <label className="mt-3 block">
        <span className="text-xs font-medium text-ink-soft">Destination URL</span>
        <input value={destination} onChange={(e) => setDestination(e.target.value)} className={`mt-1 ${inputClass}`} spellCheck={false} />
      </label>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <div className="mt-3 flex gap-2">
        <button onClick={save} disabled={busy} className={primaryBtn}>{busy ? "Saving..." : "Save"}</button>
        <button onClick={onCancel} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-ink">Cancel</button>
      </div>
    </div>
  );
}

function LinkStats({ linkId, confirm }: { linkId: number; confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean> }) {
  const [data, setData] = useState<Analytics | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/console/links/${linkId}`);
    if (!res.ok) return;
    const json = await res.json();
    setData(json.analytics as Analytics);
  }, [linkId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() sets state after the fetch resolves; this just kicks it off
    load();
  }, [load]);

  if (!data) return <p className="mt-4 text-sm text-ink-soft">Loading stats...</p>;

  const maxDay = Math.max(1, ...data.by_day.map((d) => d.clicks));

  return (
    <div className="mt-4 space-y-5 border-t border-line pt-5">
      <div>
        <p className="text-xs font-medium text-ink-soft">Clicks, last 28 days</p>
        <div className="mt-2 flex h-20 items-end gap-0.5">
          {data.by_day.length === 0 ? (
            <p className="text-sm text-ink-soft">No clicks in the last 28 days yet.</p>
          ) : (
            data.by_day.map((d) => (
              <div key={d.day} className="flex-1 rounded-t bg-ink/70" style={{ height: `${Math.max(4, (d.clicks / maxDay) * 100)}%` }} title={`${d.day}: ${d.clicks}`} />
            ))
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Breakdown title="By country (28d)" rows={data.by_country.map((c) => ({ label: `${c.country}`, clicks: c.clicks }))} />
        <Breakdown title="By source (28d)" rows={data.by_source.map((s) => ({ label: s.source, clicks: s.clicks }))} />
      </div>

      <Conversions linkId={linkId} rows={data.conversions} onChanged={load} confirm={confirm} />
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { label: string; clicks: number }[] }) {
  const total = rows.reduce((s, r) => s + r.clicks, 0) || 1;
  return (
    <div>
      <p className="text-xs font-medium text-ink-soft">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">No data yet.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {rows.map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 tabular-nums text-ink-soft">{r.clicks}</span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-ink/5">
                <div className="h-full rounded-full bg-ink/60" style={{ width: `${(r.clicks / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Conversions({ linkId, rows, onChanged, confirm }: {
  linkId: number;
  rows: Analytics["conversions"];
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
      <p className="text-xs font-medium text-ink-soft">Sales / conversions (logged by hand)</p>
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
