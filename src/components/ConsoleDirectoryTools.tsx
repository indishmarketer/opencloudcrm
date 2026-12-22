"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SafeImage from "@/components/SafeImage";
import BrandSelect from "@/components/BrandSelect";
import { useConfirm } from "@/components/ConfirmDialog";
import ConsoleDirectoryReview from "@/components/ConsoleDirectoryReview";
import ConsoleModal from "@/components/ConsoleModal";
import { Plus } from "lucide-react";
import { PRICING_OPTIONS, STATUS_LABELS, TOOL_STATUSES, type QuickDetailRow } from "@/lib/directoryFields";

type Category = { id: number; slug: string; name: string };

type Tool = {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category_id: number;
  category_name: string;
  subcategory: string | null;
  pricing_type: string;
  website_url: string;
  logo_url: string | null;
  screenshots: string[];
  screenshot_alts: Record<string, string>;
  featured: boolean;
  status: string;
  source: string;
  submitted_by_email: string | null;
  review_note: string | null;
  approved_email_sent_at: string | null;
  pending_edits: number;
  listing_tier: "free" | "paid";
  paid_at: string | null;
  backlink_verified_at: string | null;
  backlink_checked_at: string | null;
  backlink_error: string | null;
  rating: number | null;
  review_count: number;
  pricing_summary: string | null;
  pricing_note: string | null;
  highlights: string[];
  who_its_for: string[];
  limitations: string[];
  quick_details: QuickDetailRow[];
  verified_at: string | null;
};

const STATUS_OPTIONS = TOOL_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Waiting for review" },
  { value: "changes_requested", label: "Changes requested" },
  { value: "published", label: "Live" },
  { value: "rejected", label: "Not accepted" },
  { value: "draft", label: "Draft" },
];

const emptyForm = {
  name: "",
  tagline: "",
  description: "",
  category_id: "",
  subcategory: "",
  pricing_type: "free",
  website_url: "",
  logo_url: "",
  featured: false,
  status: "draft",
  rating: "",
  review_count: "",
  pricing_summary: "",
  pricing_note: "",
  highlights_text: "",
  who_its_for_text: "",
  limitations_text: "",
};

function linesFromText(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

export default function ConsoleDirectoryTools({ requests = false }: { requests?: boolean }) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [tools, setTools] = useState<Tool[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const [quickDetails, setQuickDetails] = useState<QuickDetailRow[]>([]);
  const [stampVerified, setStampVerified] = useState(false);
  const [domain, setDomain] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { confirm, dialog } = useConfirm();
  const mountedRef = useRef(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [listMessage, setListMessage] = useState("");
  const [listBusy, setListBusy] = useState("");

  async function load() {
    const [toolsRes, categoriesRes] = await Promise.all([
      fetch("/api/console/directory/tools"),
      fetch("/api/console/directory/categories"),
    ]);
    const toolsBody = await toolsRes.json();
    const categoriesBody = await categoriesRes.json();
    if (!mountedRef.current) return;
    setTools(toolsBody.tools || []);
    setCategories(categoriesBody.categories || []);
  }

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setScreenshots([]);
    setAlts({});
    setQuickDetails([]);
    setStampVerified(false);
    setDomain("");
    setLogoError("");
  }

  function startEdit(t: Tool) {
    setEditorOpen(true);
    setSaveMessage("");
    setError("");
    setEditingId(t.id);
    setForm({
      name: t.name,
      tagline: t.tagline || "",
      description: t.description || "",
      category_id: String(t.category_id),
      subcategory: t.subcategory || "",
      pricing_type: t.pricing_type,
      website_url: t.website_url,
      logo_url: t.logo_url || "",
      featured: t.featured,
      status: t.status,
      rating: t.rating != null ? String(t.rating) : "",
      review_count: t.review_count ? String(t.review_count) : "",
      pricing_summary: t.pricing_summary || "",
      pricing_note: t.pricing_note || "",
      highlights_text: (t.highlights || []).join("\n"),
      who_its_for_text: (t.who_its_for || []).join("\n"),
      limitations_text: (t.limitations || []).join("\n"),
    });
    setScreenshots(t.screenshots || []);
    setAlts(t.screenshot_alts || {});
    setQuickDetails(Array.isArray(t.quick_details) ? t.quick_details : []);
    setStampVerified(false);
    setLogoError("");
  }

  async function fetchLogo() {
    if (!domain) return;
    setLogoBusy(true);
    setLogoError("");
    const res = await fetch("/api/console/directory/fetch-logo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain }),
    });
    const body = await res.json();
    if (!res.ok) {
      setLogoError(body.error || "Couldn't fetch a logo for that domain.");
    } else {
      setForm((f) => ({ ...f, logo_url: body.url }));
    }
    setLogoBusy(false);
  }

  async function uploadLogo(file: File) {
    setLogoBusy(true);
    setLogoError("");
    const data = new FormData();
    data.append("file", file);
    const res = await fetch("/api/console/directory/upload", { method: "POST", body: data });
    const body = await res.json();
    if (!res.ok) {
      setLogoError(body.error || "Upload failed.");
    } else {
      setForm((f) => ({ ...f, logo_url: body.url }));
    }
    setLogoBusy(false);
  }

  async function uploadScreenshot(file: File) {
    setLogoBusy(true);
    const data = new FormData();
    data.append("file", file);
    const res = await fetch("/api/console/directory/upload", { method: "POST", body: data });
    const body = await res.json();
    if (res.ok) setScreenshots((s) => [...s, body.url]);
    setLogoBusy(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      name: form.name,
      tagline: form.tagline,
      description: form.description,
      category_id: Number(form.category_id),
      subcategory: form.subcategory,
      pricing_type: form.pricing_type,
      website_url: form.website_url,
      logo_url: form.logo_url,
      featured: form.featured,
      status: form.status,
      screenshots,
      screenshot_alts: alts,
      rating: form.rating.trim() === "" ? null : Number(form.rating),
      review_count: form.review_count.trim() === "" ? 0 : Number(form.review_count),
      pricing_summary: form.pricing_summary,
      pricing_note: form.pricing_note,
      highlights: linesFromText(form.highlights_text),
      who_its_for: linesFromText(form.who_its_for_text),
      limitations: linesFromText(form.limitations_text),
      quick_details: quickDetails.filter((row) => row.label.trim() && row.value.trim()),
      ...(stampVerified ? { verified: true } : {}),
    };

    const res = await fetch(
      editingId ? `/api/console/directory/tools/${editingId}` : "/api/console/directory/tools",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Something went wrong.");
    } else {
      if (!editingId && body.tool?.id) setEditingId(body.tool.id);
      setSaveMessage("Saved.");
      load();
    }
    setSaving(false);
  }

  async function handleDelete(t: Tool) {
    const ok = await confirm({ message: `Delete "${t.name}" from the directory? This can't be undone.` });
    if (!ok) return;
    await fetch(`/api/console/directory/tools/${t.id}`, { method: "DELETE" });
    load();
  }

  /** Goes and looks for our badge on the submitter’s own site. Manual,
   * never on a timer: it is an outbound request to someone else’s server
   * and the owner decides when to spend it, the same rule the analytics
   * integrations follow. */
  async function checkBadge(t: Tool) {
    setListBusy(`badge-${t.id}`);
    setError("");
    try {
      const res = await fetch(`/api/console/directory/tools/${t.id}/check-backlink`, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not check that site.");
      if (!body.found) setError(`No badge found on ${t.website_url}. ${body.reason || ""}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check that site.");
    } finally {
      setListBusy("");
    }
  }

  async function review(t: Tool, action: "approve" | "send_approval_email") {
    setListBusy(`${action}-${t.id}`);
    setListMessage("");
    const res = await fetch(`/api/console/directory/tools/${t.id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = await res.json().catch(() => ({}));
    setListBusy("");
    if (!res.ok) {
      setListMessage(body.error || "Something went wrong.");
    } else if (action === "send_approval_email") {
      setListMessage(body.email === "sent" ? `Approval email sent for ${t.name}.` : `No email needed for ${t.name} (added by an admin).`);
    }
    load();
  }

  async function fetchMissingLogos() {
    setListBusy("logos");
    setListMessage("");
    const found: string[] = [];
    const notFound: string[] = [];
    let after = 0;
    try {
      for (;;) {
        const res = await fetch("/api/console/directory/fetch-missing-logos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ after }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Logo fetch failed.");
        found.push(...body.found);
        notFound.push(...body.notFound);
        if (!body.next) break;
        after = body.next;
      }
      setListMessage(
        found.length === 0 && notFound.length === 0
          ? "Every tool already has a logo."
          : `Added ${found.length} logo(s).${notFound.length ? ` No logo found for: ${notFound.join(", ")}. Upload those by hand.` : ""}`
      );
    } catch (err) {
      setListMessage(err instanceof Error ? err.message : "Logo fetch failed.");
    }
    setListBusy("");
    load();
  }

  async function handlePublishAllPending() {
    const pending = tools.filter((t) => t.status === "pending");
    if (pending.length === 0) return;
    const ok = await confirm({ message: `Approve and publish all ${pending.length} waiting tool(s)? Each submitter gets an email.` });
    if (!ok) return;
    await Promise.all(
      pending.map((t) =>
        fetch(`/api/console/directory/tools/${t.id}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve" }),
        })
      )
    );
    load();
  }

  const categoryOptions = categories.map((c) => ({ value: String(c.id), label: c.name }));
  const needle = search.trim().toLowerCase();
  const visibleTools = tools.filter((t) => requests
    ? t.source !== "manual" && t.status !== "published"
    : t.source === "manual" || t.status === "published");
  const shown = visibleTools.filter(
    (t) =>
      (filter === "all" || t.status === filter) &&
      (!needle || t.name.toLowerCase().includes(needle) || (t.submitted_by_email || "").toLowerCase().includes(needle))
  );

  return (
    <div>
      {requests && <ConsoleDirectoryReview
        tools={tools}
        categories={categories}
        onChanged={load}
        onEdit={(id) => {
          const t = tools.find((x) => x.id === id);
          if (t) startEdit(t);
        }}
      />}

      {!requests && <div className="flex justify-end">
        <button type="button" onClick={() => { resetForm(); setError(""); setSaveMessage(""); setEditorOpen(true); }}
          className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-80">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add Tool
        </button>
      </div>}
      {editorOpen && <ConsoleModal title={editingId ? "Edit tool" : "Add a tool"} wide closeOnEscape={false} onClose={() => setEditorOpen(false)}>
      <form onSubmit={handleSubmit} className="rounded-2xl border border-line p-6">
        <p className="font-display text-lg font-semibold">
          {editingId ? "Edit tool" : "Add a tool"}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            placeholder="Tool name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink sm:col-span-2"
          />
          <input
            placeholder="Tagline (one line)"
            value={form.tagline}
            onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink sm:col-span-2"
          />
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={4}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink sm:col-span-2"
          />
          <BrandSelect
            value={form.category_id}
            onChange={(v) => setForm((f) => ({ ...f, category_id: v }))}
            options={categoryOptions}
            placeholder="Category"
          />
          <input
            placeholder="Subcategory (optional)"
            value={form.subcategory}
            onChange={(e) => setForm((f) => ({ ...f, subcategory: e.target.value }))}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
          <BrandSelect
            value={form.pricing_type}
            onChange={(v) => setForm((f) => ({ ...f, pricing_type: v }))}
            options={PRICING_OPTIONS}
          />
          <input
            placeholder="Website or GitHub link"
            value={form.website_url}
            onChange={(e) => setForm((f) => ({ ...f, website_url: e.target.value }))}
            required
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
          <input
            type="number"
            min="0"
            max="5"
            step="0.1"
            placeholder="Rating (0–5, e.g. 4.8)"
            value={form.rating}
            onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
          <input
            type="number"
            min="0"
            step="1"
            placeholder="Review count (e.g. 124)"
            value={form.review_count}
            onChange={(e) => setForm((f) => ({ ...f, review_count: e.target.value }))}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
          <input
            placeholder="Hero pricing summary (e.g. Free tier · Open-source)"
            value={form.pricing_summary}
            onChange={(e) => setForm((f) => ({ ...f, pricing_summary: e.target.value }))}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
          <input
            placeholder="Hero pricing sub-note (e.g. Cloud from $15/mo)"
            value={form.pricing_note}
            onChange={(e) => setForm((f) => ({ ...f, pricing_note: e.target.value }))}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
        </div>

        <div className="mt-4 grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <p className="text-sm font-medium">Page sections (optional — one item per line)</p>
            <p className="mt-0.5 text-xs text-ink-soft">Populates the &ldquo;About &amp; What You Can Do&rdquo; checklist and &ldquo;Who It&apos;s For &amp; Limitations&rdquo; columns.</p>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-ink-soft">What you can do (✓)</span>
            <textarea
              rows={4}
              placeholder="Drag-and-drop workflow builder&#10;200+ pre-built connectors"
              value={form.highlights_text}
              onChange={(e) => setForm((f) => ({ ...f, highlights_text: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs outline-none focus:border-ink"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-ink-soft">Who it&apos;s for (✓)</span>
            <textarea
              rows={4}
              placeholder="Teams seeking self-hosted automation&#10;Privacy-conscious companies"
              value={form.who_its_for_text}
              onChange={(e) => setForm((f) => ({ ...f, who_its_for_text: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs outline-none focus:border-ink"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-ink-soft">Limitations (⚠)</span>
            <textarea
              rows={4}
              placeholder="Self-hosting requires basic setup&#10;Cloud free tier caps runs"
              value={form.limitations_text}
              onChange={(e) => setForm((f) => ({ ...f, limitations_text: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs outline-none focus:border-ink"
            />
          </label>
        </div>

        <div className="mt-4 rounded-lg border border-line p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">Quick Details &amp; Pricing rows</p>
              <p className="text-xs text-ink-soft">Key/value pairs shown in the Quick Details table (leave empty for automatic defaults).</p>
            </div>
            <button
              type="button"
              onClick={() => setQuickDetails((rows) => [...rows, { label: "", value: "" }])}
              className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:border-ink"
            >
              + Add row
            </button>
          </div>
          {quickDetails.length > 0 && (
            <div className="mt-3 space-y-2">
              {quickDetails.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    placeholder="Label (e.g. Self-Hosting)"
                    value={row.label}
                    onChange={(e) => setQuickDetails((rows) => rows.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))}
                    className="w-44 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs outline-none focus:border-ink"
                  />
                  <input
                    placeholder="Value (e.g. Docker, GitHub)"
                    value={row.value}
                    onChange={(e) => setQuickDetails((rows) => rows.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))}
                    className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs outline-none focus:border-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setQuickDetails((rows) => rows.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-lg border border-line p-4">
          <p className="text-sm font-medium">Logo</p>
          <p className="mt-1 text-xs text-ink-soft">
            Fetch the real logo from the tool&apos;s own domain, or upload one directly. Every logo is
            re-hosted on our own storage, never linked straight from the source site.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {form.logo_url && (
              <SafeImage src={form.logo_url} alt={`${form.name || "Tool"} logo`} width={40} height={40} className="h-10 w-10 rounded-md border border-line" />
            )}
            <input
              placeholder="tool-domain.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
            />
            <button
              type="button"
              onClick={fetchLogo}
              disabled={logoBusy || !domain}
              className="rounded-lg border border-line px-3 py-2 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50"
            >
              {logoBusy ? "Working..." : "Fetch logo"}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={logoBusy}
              className="rounded-lg border border-line px-3 py-2 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50"
            >
              Upload instead
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])}
            />
          </div>
          {logoError && <p className="mt-2 text-xs text-red-600">{logoError}</p>}
        </div>

        <div className="mt-4 rounded-lg border border-line p-4">
          <p className="text-sm font-medium">Screenshots</p>
          <p className="mt-1 text-xs text-ink-soft">Describe what each screenshot shows. This is the alt text Google and screen readers use.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {screenshots.map((s, i) => (
              <div key={s} className="relative w-40">
                <SafeImage src={s} alt={alts[s] || `${form.name || "Tool"} screenshot ${i + 1}`} width={160} height={90} className="h-[90px] w-40 rounded-md border border-line object-cover object-top" />
                <input
                  placeholder="Alt text"
                  value={alts[s] || ""}
                  onChange={(e) => setAlts((a) => ({ ...a, [s]: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-paper px-2 py-1 text-xs outline-none focus:border-ink"
                />
                <button
                  type="button"
                  onClick={() => setScreenshots((arr) => arr.filter((_, idx) => idx !== i))}
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-xs text-paper"
                >
                  ×
                </button>
              </div>
            ))}
            <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-md border border-dashed border-line text-xs text-ink-soft hover:border-ink">
              +
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadScreenshot(e.target.files[0])}
              />
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
            />
            Featured
          </label>
          {editingId && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={stampVerified}
                onChange={(e) => setStampVerified(e.target.checked)}
              />
              Mark verified now
            </label>
          )}
          <BrandSelect
            value={form.status}
            onChange={(v) => setForm((f) => ({ ...f, status: v }))}
            options={STATUS_OPTIONS}
            compact
            className="w-40"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-80 disabled:opacity-50"
          >
            {saving ? "Saving..." : editingId ? "Save changes" : "Add tool"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        {saveMessage && <p role="status" className="mt-2 text-sm text-ink">{saveMessage}</p>}
      </form>
      </ConsoleModal>}

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <BrandSelect value={filter} onChange={setFilter} options={FILTERS} compact className="w-48" />
        <input
          placeholder="Search name or submitter"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-ink"
        />
        <button
          onClick={fetchMissingLogos}
          disabled={listBusy === "logos"}
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50"
        >
          {listBusy === "logos" ? "Fetching logos..." : `Fetch missing logos (${tools.filter((t) => !t.logo_url).length})`}
        </button>
        {requests && tools.some((t) => t.status === "pending") && (
          <button
            onClick={handlePublishAllPending}
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink"
          >
            Approve all waiting
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        {shown.length} of {visibleTools.length} {requests ? "requests" : "tools"}
      </p>
      {listMessage && <p className="mt-2 text-sm text-ink">{listMessage}</p>}

      <div className="mt-2 space-y-2">
        {shown.length === 0 && <p className="text-sm text-ink-soft">No tools here.</p>}
        {shown.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
            {t.logo_url ? (
              <SafeImage src={t.logo_url} alt={`${t.name} logo`} width={36} height={36} className="h-9 w-9 shrink-0 rounded-md border border-line" />
            ) : (
              <div className="h-9 w-9 shrink-0 rounded-md border border-line bg-paper-soft" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {t.name}{" "}
                <span className="text-xs font-normal text-ink-soft">
                  {t.category_name}
                  {t.subcategory ? ` / ${t.subcategory}` : ""}
                </span>
              </p>
              <p className="truncate text-xs text-ink-soft">{t.tagline}</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                t.status === "published"
                  ? "bg-green-100 text-green-700"
                  : t.status === "pending"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-paper-soft text-ink-soft"
              }`}
            >
              {STATUS_LABELS[t.status] || t.status}
              {t.source === "api" ? " · via API" : ""}
              {t.source === "user" ? ` · submitted by ${t.submitted_by_email || "a user"}` : ""}
              {t.pending_edits > 0 ? " · edit requested" : ""}
            </span>
            {t.listing_tier === "free" && t.status !== "published" && (
              <button
                onClick={() => checkBadge(t)}
                disabled={listBusy === `badge-${t.id}`}
                title={t.backlink_error || undefined}
                className={`shrink-0 text-xs font-medium hover:underline disabled:opacity-50 ${
                  t.backlink_verified_at ? "text-ink-soft" : "text-ink"
                }`}
              >
                {listBusy === `badge-${t.id}`
                  ? "Checking..."
                  : t.backlink_verified_at
                    ? "Badge found"
                    : t.backlink_checked_at
                      ? "Badge missing, re-check"
                      : "Check badge"}
              </button>
            )}
            {t.status !== "published" && (
              <button
                onClick={() => review(t, "approve")}
                disabled={listBusy === `approve-${t.id}`}
                className="shrink-0 text-xs font-medium text-ink hover:underline disabled:opacity-50"
              >
                Approve
              </button>
            )}
            {t.status === "published" && t.source === "user" && !t.approved_email_sent_at && (
              <button
                onClick={() => review(t, "send_approval_email")}
                disabled={listBusy === `send_approval_email-${t.id}`}
                className="shrink-0 text-xs font-medium text-ink hover:underline disabled:opacity-50"
              >
                Send approval email
              </button>
            )}
            <button onClick={() => startEdit(t)} className="shrink-0 text-xs font-medium text-ink hover:underline">
              Edit
            </button>
            <Link href={`/console/directory/tools/${t.id}/page-sections`} className="shrink-0 text-xs font-medium text-ink hover:underline">
              Page sections
            </Link>
            <button
              onClick={() => handleDelete(t)}
              className="shrink-0 text-xs font-medium text-red-600 hover:underline"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
      {dialog}
    </div>
  );
}
