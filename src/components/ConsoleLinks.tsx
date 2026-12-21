"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useConfirm } from "@/components/ConfirmDialog";
import ConsoleModal from "@/components/ConsoleModal";
import BrandSelect from "@/components/BrandSelect";
import AnchoredPopover from "@/components/AnchoredPopover";
import { formatDay } from "@/lib/formatDate";

type CategoryRef = { id: number; name: string };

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
  categories: CategoryRef[];
};

type CategoryRow = {
  id: number;
  name: string;
  link_count: number;
  total_clicks: number;
  clicks_28d: number;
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
function IconFolderMove() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M3 7.5a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8.5A1.5 1.5 0 0 1 20.5 10v8a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 18V7.5Z" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 12.5v4M10 14.5h4" strokeLinecap="round" /></svg>;
}
function IconFolder() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M3 7.5a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8.5A1.5 1.5 0 0 1 20.5 10v8a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 18V7.5Z" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconChevronRight() {
  return <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function iconBtn(extra = "") {
  return `grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-ink hover:text-ink ${extra}`;
}

export default function ConsoleLinks({ siteUrl }: { siteUrl: string }) {
  const { confirm, dialog } = useConfirm();
  const router = useRouter();
  const sp = useSearchParams();
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [categories, setCategories] = useState<CategoryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [base, setBase] = useState(siteUrl.replace(/\/$/, ""));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<LinkRow | null>(null);
  const [movingLink, setMovingLink] = useState<LinkRow | null>(null);
  // Bumped on every mutation so a category's own detail view (which fetches
  // its links independently) remounts and refetches -- otherwise moving a
  // link into/out of the open category from elsewhere (the list's quick
  // action, the edit modal) would leave the detail view showing stale data.
  const [refreshKey, setRefreshKey] = useState(0);

  // Tab, the analytics link filter, and the open category all live in the
  // URL, so the browser Back button steps back through them (open a link's
  // analytics -> Back returns to the Links list) instead of leaving the
  // page entirely.
  const tab: "links" | "categories" | "analytics" =
    sp.get("tab") === "analytics" ? "analytics" : sp.get("tab") === "categories" ? "categories" : "links";
  const focusLink = sp.get("link") || "all";
  const openCategory = sp.get("category") || null;

  const go = useCallback((next: { tab?: "links" | "categories" | "analytics"; link?: string; category?: string | null }, push = true) => {
    const params = new URLSearchParams(sp.toString());
    if (next.tab !== undefined) params.set("tab", next.tab);
    if (next.link !== undefined) {
      if (next.link === "all") params.delete("link");
      else params.set("link", next.link);
    }
    if (next.category !== undefined) {
      if (next.category === null) params.delete("category");
      else params.set("category", next.category);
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
    setRefreshKey((k) => k + 1);
  }, []);

  const loadCategories = useCallback(async () => {
    const res = await fetch("/api/console/links/categories");
    if (res.ok) setCategories((await res.json()).categories as CategoryRow[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load()/loadCategories() set state once their fetch resolves; this just kicks them off
    load();
    loadCategories();
  }, [load, loadCategories]);

  return (
    <div>
      {dialog}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <div className="flex gap-1 text-sm" role="tablist">
          {(["links", "categories", "analytics"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => go({ tab: t, link: "all", category: null })}
              className={`-mb-px border-b-2 px-4 py-2 font-medium transition-colors ${tab === t ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
            >
              {t === "links" ? "Links" : t === "categories" ? "Categories" : "Analytics"}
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
            categories={categories}
            base={base}
            onCreate={() => setCreating(true)}
            onEdit={(l) => setEditing(l)}
            onAnalytics={(id) => go({ tab: "analytics", link: String(id) })}
            onMoveCategory={(l) => setMovingLink(l)}
            onOpenCategory={(id) => go({ tab: "categories", category: String(id) })}
            onChanged={load}
            confirm={confirm}
          />
        ) : tab === "categories" ? (
          <CategoriesTab
            categories={categories}
            openCategory={openCategory}
            refreshKey={refreshKey}
            base={base}
            onOpen={(id) => go({ category: id === null ? null : String(id) }, false)}
            onChanged={() => { loadCategories(); load(); }}
            onEditLink={(l) => setEditing(l)}
            onAnalyticsLink={(id) => go({ tab: "analytics", link: String(id) })}
            onMoveCategory={(l) => setMovingLink(l)}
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
          categories={categories}
          onClose={() => setCreating(false)}
          onSaved={() => { setCreating(false); go({ tab: "links", link: "all", category: null }, false); load(); loadCategories(); }}
        />
      )}
      {editing && (
        <LinkFormModal
          base={base}
          link={editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); loadCategories(); }}
        />
      )}
      {movingLink && (
        <MoveToCategoryModal
          link={movingLink}
          categories={categories}
          onClose={() => setMovingLink(null)}
          onSaved={() => { setMovingLink(null); load(); loadCategories(); }}
          onCategoryCreated={loadCategories}
        />
      )}
    </div>
  );
}

/* ---- Links tab ---------------------------------------------------------- */
const PAGE_SIZES = [10, 25, 50];

function LinksTab({ links, categories, categoryContext, base, onCreate, onEdit, onAnalytics, onMoveCategory, onOpenCategory, onChanged, confirm }: {
  links: LinkRow[] | null;
  categories: CategoryRow[] | null;
  /** When shown inside a category's own detail view, the id of that
   * category -- enables the extra "Remove from this category" bulk action,
   * which doesn't make sense from the plain Links tab. */
  categoryContext?: number;
  base: string;
  onCreate: () => void;
  onEdit: (l: LinkRow) => void;
  onAnalytics: (id: number) => void;
  onMoveCategory: (l: LinkRow) => void;
  onOpenCategory?: (id: number) => void;
  onChanged: () => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [q, setQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkMoving, setBulkMoving] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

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
  const filtered = links.filter((l) => {
    if (categoryContext === undefined && categoryFilter !== "all") {
      if (categoryFilter === "uncategorized") {
        if (l.categories.length > 0) return false;
      } else {
        const targetId = Number(categoryFilter);
        if (!l.categories.some((c) => c.id === targetId)) return false;
      }
    }
    if (!needle) return true;
    return (
      l.label.toLowerCase().includes(needle) ||
      l.slug.toLowerCase().includes(needle) ||
      l.destination_url.toLowerCase().includes(needle)
    );
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const allFilteredSelected = filtered.length > 0 && filtered.every((l) => selected.has(l.id));
  const selectedLinks = links.filter((l) => selected.has(l.id));

  function toggleOne(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAllFiltered() {
    setSelected((prev) => {
      if (allFilteredSelected) {
        const next = new Set(prev);
        for (const l of filtered) next.delete(l.id);
        return next;
      }
      const next = new Set(prev);
      for (const l of filtered) next.add(l.id);
      return next;
    });
  }

  async function bulkDelete() {
    const ids = [...selected];
    const ok = await confirm({
      message: `Delete ${ids.length} short link${ids.length === 1 ? "" : "s"}? Their click history is deleted too and the slugs become free again.`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      await Promise.all(ids.map((id) => fetch(`/api/console/links/${id}`, { method: "DELETE" })));
      setSelected(new Set());
      onChanged();
    } finally {
      setBulkBusy(false);
    }
  }

  async function bulkRemoveFromCategory() {
    if (categoryContext === undefined) return;
    const ids = [...selected];
    const ok = await confirm({
      message: `Remove ${ids.length} link${ids.length === 1 ? "" : "s"} from this category? They are not deleted, only taken out of this folder.`,
      confirmLabel: "Remove",
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedLinks.map((l) => {
          const nextIds = l.categories.map((c) => c.id).filter((id) => id !== categoryContext);
          return fetch(`/api/console/links/${l.id}/categories`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ categoryIds: nextIds }),
          });
        }),
      );
      setSelected(new Set());
      onChanged();
    } finally {
      setBulkBusy(false);
    }
  }

  async function applyBulkMove(addCategoryIds: number[]) {
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedLinks.map((l) => {
          const nextIds = [...new Set([...l.categories.map((c) => c.id), ...addCategoryIds])];
          return fetch(`/api/console/links/${l.id}/categories`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ categoryIds: nextIds }),
          });
        }),
      );
      setSelected(new Set());
      setBulkMoving(false);
      onChanged();
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(0); }}
          placeholder="Search by name, short link or destination…"
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink sm:w-80"
        />
        {categoryContext === undefined && categories && categories.length > 0 && (
          <BrandSelect
            value={categoryFilter}
            onChange={(v) => { setCategoryFilter(v); setPage(0); }}
            ariaLabel="Filter by category"
            className="w-full sm:w-52"
            options={[
              { value: "all", label: "All categories" },
              { value: "uncategorized", label: "Uncategorized" },
              ...categories.map((c) => ({ value: String(c.id), label: `${c.name} (${c.link_count})` })),
            ]}
          />
        )}
      </div>

      {selected.size > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper-soft/70 px-3 py-2">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <button onClick={() => setBulkMoving(true)} disabled={bulkBusy} className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50">
            Move to category
          </button>
          {categoryContext !== undefined && (
            <button onClick={bulkRemoveFromCategory} disabled={bulkBusy} className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink disabled:opacity-50">
              Remove from this category
            </button>
          )}
          <button onClick={bulkDelete} disabled={bulkBusy} className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:border-red-600 disabled:opacity-50">
            {bulkBusy ? "Working…" : "Delete"}
          </button>
          <button onClick={() => setSelected(new Set())} className="text-xs text-ink-soft hover:underline">Clear selection</button>
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper shadow-sm">
        <table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-paper-soft/60 text-left text-xs uppercase tracking-wide text-ink-soft">
              <th className="w-12 px-4 py-2.5">
                <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} aria-label="Select all" className="h-4 w-4 rounded border-line" />
              </th>
              <th className="w-[28%] px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Short link</th>
              <th className="w-[124px] whitespace-nowrap px-4 py-2.5 font-medium">Clicks</th>
              <th className="w-[184px] whitespace-nowrap px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-soft">
                  {needle ? `No links match “${q}”.` : "No links in this category."}
                </td>
              </tr>
            ) : rows.map((link) => (
              <LinkRowView
                key={link.id}
                link={link}
                base={base}
                selected={selected.has(link.id)}
                onToggleSelect={() => toggleOne(link.id)}
                onEdit={onEdit}
                onAnalytics={onAnalytics}
                onMoveCategory={onMoveCategory}
                onOpenCategory={onOpenCategory}
                onChanged={onChanged}
                confirm={confirm}
              />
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

      {bulkMoving && (
        <BulkMoveModal
          count={selected.size}
          categories={categories}
          busy={bulkBusy}
          onClose={() => setBulkMoving(false)}
          onApply={applyBulkMove}
        />
      )}
    </div>
  );
}

/* ---- Bulk move-to-category modal (additive -- existing categories on
 * each selected link are kept, the picked ones are added) ---------------- */
function BulkMoveModal({ count, categories, busy, onClose, onApply }: {
  count: number;
  categories: CategoryRow[] | null;
  busy: boolean;
  onClose: () => void;
  onApply: (categoryIds: number[]) => void;
}) {
  const [categoryIds, setCategoryIds] = useState<number[]>([]);

  return (
    <ConsoleModal title={`Move ${count} link${count === 1 ? "" : "s"} to category`} onClose={onClose} size="md">
      <div className="space-y-4">
        <CategoryPicker categories={categories} selected={categoryIds} onChange={setCategoryIds} />
        <p className="text-xs text-ink-soft">Adds these links to the categories you pick. Any categories they&apos;re already in are kept.</p>
        <div className="flex gap-2 pt-1">
          <button onClick={() => onApply(categoryIds)} disabled={busy || categoryIds.length === 0} className={primaryBtn}>
            {busy ? "Moving..." : "Move"}
          </button>
          <button onClick={onClose} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-ink">Cancel</button>
        </div>
      </div>
    </ConsoleModal>
  );
}

function StatusDot({ active }: { active: boolean }) {
  const label = active ? "Active" : "Inactive";
  return (
    <span
      role="status"
      tabIndex={0}
      aria-label={label}
      className="group/dot relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
    >
      <span
        className={`h-2 w-2 rounded-full ${
          active ? "bg-emerald-500 ring-2 ring-emerald-500/20" : "bg-ink-soft/40 ring-2 ring-ink/10"
        }`}
      />
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-0.5 text-[11px] font-medium text-paper opacity-0 shadow-sm transition-opacity duration-150 group-hover/dot:opacity-100 group-focus-visible/dot:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

/** Keeps every link row at a single compact line for folders regardless of
 * how many categories a link belongs to: shows the primary folder chip plus
 * a "+N" button that opens an anchored popover listing all folders. */
function CategorySummary({ link, onOpenCategory, onManageCategories }: {
  link: LinkRow;
  onOpenCategory?: (id: number) => void;
  onManageCategories: () => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  if (link.categories.length === 0) return null;

  const first = link.categories[0];
  const restCount = link.categories.length - 1;
  const chipClass = "inline-flex max-w-[150px] items-center gap-1 rounded-full bg-paper-soft px-2 py-0.5 text-xs text-ink-soft transition-colors hover:bg-ink/10 hover:text-ink [&>svg]:h-3 [&>svg]:w-3 [&>svg]:shrink-0";

  return (
    <div className="mt-1 flex items-center gap-1 whitespace-nowrap">
      {onOpenCategory ? (
        <button type="button" onClick={() => onOpenCategory(first.id)} title={first.name} className={chipClass}>
          <IconFolder />
          <span className="truncate">{first.name}</span>
        </button>
      ) : (
        <span title={first.name} className="inline-flex max-w-[150px] items-center gap-1 rounded-full bg-paper-soft px-2 py-0.5 text-xs text-ink-soft [&>svg]:h-3 [&>svg]:w-3 [&>svg]:shrink-0">
          <IconFolder />
          <span className="truncate">{first.name}</span>
        </span>
      )}

      {restCount > 0 && (
        <>
          <button
            ref={trigger}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={`Show all ${link.categories.length} categories`}
            title={link.categories.map((c) => c.name).join(", ")}
            className="inline-flex shrink-0 items-center rounded-full bg-paper-soft px-1.5 py-0.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-ink/10 hover:text-ink"
          >
            +{restCount}
          </button>
          <AnchoredPopover anchor={trigger} open={open} onClose={close} width={220} align="start" className="p-2">
            <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-soft">
              Categories ({link.categories.length})
            </p>
            <div className="space-y-0.5">
              {link.categories.map((c) =>
                onOpenCategory ? (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => { close(); onOpenCategory(c.id); }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-ink transition-colors hover:bg-paper-soft [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:shrink-0 [&>svg]:text-ink-soft"
                  >
                    <IconFolder />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  </button>
                ) : (
                  <div
                    key={c.id}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:shrink-0 [&>svg]:text-ink-soft"
                  >
                    <IconFolder />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  </div>
                ),
              )}
            </div>
            <div className="mt-1.5 border-t border-line pt-1.5">
              <button
                type="button"
                onClick={() => { close(); onManageCategories(); }}
                className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-xs font-medium text-ink-soft transition-colors hover:bg-paper-soft hover:text-ink"
              >
                Manage categories…
              </button>
            </div>
          </AnchoredPopover>
        </>
      )}
    </div>
  );
}

/** Rolls overflowing text smoothly back-and-forth inside its clipped track
 * while staying completely still whenever the text fits. Hovering pauses it. */
function RollingText({ children, measureKey, className = "", title }: {
  children: React.ReactNode;
  measureKey: string;
  className?: string;
  title?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;

    const measure = () => {
      const overflow = Math.ceil(text.scrollWidth - box.clientWidth);
      const next = overflow > 2 ? overflow : 0;
      setShift((prev) => (prev === next ? prev : next));
    };

    const raf = requestAnimationFrame(measure);
    if (typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(raf);
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(text);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [measureKey]);

  const style = shift > 0
    ? ({
        "--roll-shift": `-${shift}px`,
        "--roll-duration": `${Math.max(6, Math.min(22, Math.round(shift / 28) + 4))}s`,
      } as React.CSSProperties)
    : undefined;

  return (
    <div ref={boxRef} title={title} className={`group/roll min-w-0 overflow-hidden ${className}`}>
      <span
        ref={textRef}
        style={style}
        className={`inline-block whitespace-nowrap ${shift > 0 ? "rolling-marquee" : ""}`}
      >
        {children}
      </span>
    </div>
  );
}

function LinkRowView({ link, base, selected, onToggleSelect, onEdit, onAnalytics, onMoveCategory, onOpenCategory, onChanged, confirm }: {
  link: LinkRow;
  base: string;
  selected: boolean;
  onToggleSelect: () => void;
  onEdit: (l: LinkRow) => void;
  onAnalytics: (id: number) => void;
  onMoveCategory: (l: LinkRow) => void;
  onOpenCategory?: (id: number) => void;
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
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={`Select ${link.label || link.slug}`}
          className="h-4 w-4 rounded border-line"
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex min-h-[40px] flex-col justify-center">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 truncate font-medium text-ink" title={link.label || undefined}>
              {link.label || <span className="text-ink-soft">(no name)</span>}
            </span>
            <StatusDot active={link.active} />
          </div>
          <CategorySummary
            link={link}
            onOpenCategory={onOpenCategory}
            onManageCategories={() => onMoveCategory(link)}
          />
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex min-h-[40px] min-w-0 flex-col justify-center">
          <div className="flex min-w-0 items-center gap-1.5">
            <RollingText measureKey={shortDisplay} className="flex-1" title={shortDisplay}>
              <a href={shortUrl} target="_blank" rel="noreferrer" className="text-ink hover:underline">{shortDisplay}</a>
            </RollingText>
            <button onClick={copy} title="Copy short link" aria-label="Copy short link" className="grid h-6 w-6 shrink-0 place-items-center rounded text-ink-soft hover:text-ink">
              <IconCopy />
            </button>
            {copied && <span className="shrink-0 text-xs text-emerald-600">Copied</span>}
          </div>
          <RollingText measureKey={link.destination_url} className="mt-0.5 text-xs text-ink-soft" title={link.destination_url}>
            <span>{link.destination_url}</span>
          </RollingText>
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3 tabular-nums">
        <span className="font-semibold">{link.total_clicks}</span>
        <span className="ml-1 text-xs text-ink-soft">({link.clicks_28d} in 28d)</span>
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <div className="flex items-center justify-end gap-2">
          <button onClick={() => onAnalytics(link.id)} title="Analytics" aria-label={`Analytics for ${link.label || link.slug}`} className={iconBtn()}><IconChart /></button>
          <button onClick={() => onMoveCategory(link)} title="Move to category" aria-label={`Move ${link.label || link.slug} to a category`} className={iconBtn()}><IconFolderMove /></button>
          <button onClick={() => onEdit(link)} title="Edit" aria-label={`Edit ${link.label || link.slug}`} className={iconBtn()}><IconEdit /></button>
          <button onClick={remove} title="Delete" aria-label={`Delete ${link.label || link.slug}`} className={iconBtn("hover:border-red-600! hover:text-red-600!")}><IconTrash /></button>
        </div>
      </td>
    </tr>
  );
}

/* ---- Category picker (checkbox list + inline create), shared by the
 * create/edit link form and the quick "move to category" action ---------- */
function CategoryPicker({ categories, selected, onChange, onCategoryCreated }: {
  categories: CategoryRow[] | null;
  selected: number[];
  onChange: (ids: number[]) => void;
  onCategoryCreated?: () => void;
}) {
  const [localExtra, setLocalExtra] = useState<CategoryRow[]>([]);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const list = [...(categories ?? []), ...localExtra];

  function toggle(id: number) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  async function createAndSelect() {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setErr(null);
    try {
      const res = await fetch("/api/console/links/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not create category."); return; }
      // Shown and checked immediately -- the parent's category list only
      // refetches once this form is saved, which would otherwise make a
      // category just created here (and already ticked) vanish from view.
      setLocalExtra((prev) => [...prev, { ...data.category, link_count: 0, total_clicks: 0, clicks_28d: 0 }]);
      onChange([...selected, data.category.id]);
      setNewName("");
      onCategoryCreated?.();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <span className="text-xs font-medium text-ink-soft">Categories</span>
      <div className="mt-1 max-h-36 space-y-0.5 overflow-y-auto rounded-lg border border-line bg-paper p-2">
        {list.length === 0 ? (
          <p className="px-1 py-1 text-xs text-ink-soft">No categories yet. Create one below.</p>
        ) : (
          list.map((c) => (
            <label key={c.id} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-paper-soft">
              <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} className="h-4 w-4 rounded border-line" />
              <span>{c.name}</span>
            </label>
          ))
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createAndSelect(); } }}
          placeholder="New category name…"
          className="flex-1 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-ink"
        />
        <button type="button" onClick={createAndSelect} disabled={creating || !newName.trim()} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-50">
          {creating ? "Creating…" : "+ Create"}
        </button>
      </div>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}

/* ---- Create / edit modal ------------------------------------------------ */
function LinkFormModal({ base, link, categories, onClose, onSaved }: {
  base: string;
  link?: LinkRow;
  categories: CategoryRow[] | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = !!link;
  const [slug, setSlug] = useState(link?.slug ?? "");
  const [label, setLabel] = useState(link?.label ?? "");
  const [destination, setDestination] = useState(link?.destination_url ?? "");
  const [active, setActive] = useState(link?.active ?? true);
  const [categoryIds, setCategoryIds] = useState<number[]>(link?.categories.map((c) => c.id) ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch(editing ? `/api/console/links/${link!.id}` : "/api/console/links", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, label, destination_url: destination, active, categoryIds }),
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
        <CategoryPicker categories={categories} selected={categoryIds} onChange={setCategoryIds} />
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

/* ---- Move-to-category modal (quick action from the links list) --------- */
function MoveToCategoryModal({ link, categories, onClose, onSaved, onCategoryCreated }: {
  link: LinkRow;
  categories: CategoryRow[] | null;
  onClose: () => void;
  onSaved: () => void;
  onCategoryCreated: () => void;
}) {
  const [categoryIds, setCategoryIds] = useState<number[]>(link.categories.map((c) => c.id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/console/links/${link.id}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryIds }),
      });
      if (!res.ok) { setErr("Could not update categories."); return; }
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConsoleModal title={`Move "${link.label || `/${link.slug}`}" to category`} onClose={onClose} size="md">
      <div className="space-y-4">
        <CategoryPicker categories={categories} selected={categoryIds} onChange={setCategoryIds} onCategoryCreated={onCategoryCreated} />
        <p className="text-xs text-ink-soft">A link can sit in any number of categories, or none.</p>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-2 pt-1">
          <button onClick={save} disabled={busy} className={primaryBtn}>{busy ? "Saving..." : "Save"}</button>
          <button onClick={onClose} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-ink">Cancel</button>
        </div>
      </div>
    </ConsoleModal>
  );
}

/* ---- Categories tab ------------------------------------------------------ */
function CategoriesTab({ categories, openCategory, refreshKey, base, onOpen, onChanged, onEditLink, onAnalyticsLink, onMoveCategory, confirm }: {
  categories: CategoryRow[] | null;
  openCategory: string | null;
  refreshKey: number;
  base: string;
  onOpen: (id: number | null) => void;
  onChanged: () => void;
  onEditLink: (l: LinkRow) => void;
  onAnalyticsLink: (id: number) => void;
  onMoveCategory: (l: LinkRow) => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<CategoryRow | null>(null);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function createCategory() {
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/console/links/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not create category."); return; }
      setNewName("");
      setCreating(false);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  if (openCategory) {
    return (
      <CategoryDetailView
        key={`${openCategory}-${refreshKey}`}
        categoryId={Number(openCategory)}
        categories={categories}
        base={base}
        onBack={() => onOpen(null)}
        onOpenCategory={(id) => onOpen(id)}
        onChanged={onChanged}
        onEditLink={onEditLink}
        onAnalyticsLink={onAnalyticsLink}
        onMoveCategory={onMoveCategory}
        confirm={confirm}
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">Folders for your links -- a link can sit in any number of categories.</p>
        <button onClick={() => setCreating(true)} className="rounded-full border border-line px-4 py-2 text-sm font-medium transition-colors hover:border-ink">
          + New category
        </button>
      </div>

      {creating && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-paper-soft/60 p-3">
          <label className="block flex-1">
            <span className="text-xs text-ink-soft">Category name</span>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createCategory(); } }}
              placeholder="VPS affiliate links"
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <button onClick={createCategory} disabled={busy || !newName.trim()} className={primaryBtn}>{busy ? "Creating…" : "Create"}</button>
          <button onClick={() => { setCreating(false); setNewName(""); setErr(null); }} className="rounded-full border border-line px-4 py-2 text-sm font-medium transition-colors hover:border-ink">Cancel</button>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}

      <div className="mt-4">
        {categories === null ? (
          <p className="text-sm text-ink-soft">Loading...</p>
        ) : categories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper p-10 text-center shadow-sm">
            <p className="text-sm text-ink-soft">No categories yet.</p>
            <button onClick={() => setCreating(true)} className={`mt-4 ${primaryBtn}`}>+ Create your first category</button>
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper shadow-sm">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper-soft/40">
                <button onClick={() => onOpen(c.id)} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-paper-soft text-ink-soft transition-colors group-hover:bg-ink/10 group-hover:text-ink">
                    <IconFolder />
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium text-ink">{c.name}</span>
                    <span className="shrink-0 rounded-full bg-paper-soft px-2 py-0.5 text-xs text-ink-soft">
                      {c.link_count} link{c.link_count === 1 ? "" : "s"}
                    </span>
                    <span className="shrink-0 text-ink-soft/60 opacity-0 transition-opacity group-hover:opacity-100">
                      <IconChevronRight />
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="tabular-nums text-sm text-ink-soft">
                    <span className="font-semibold text-ink">{c.clicks_28d}</span> in 28d / {c.total_clicks} all
                  </span>
                  <button onClick={() => setRenaming(c)} title="Rename" aria-label={`Rename ${c.name}`} className={iconBtn()}><IconEdit /></button>
                  <button
                    onClick={async () => {
                      const ok = await confirm({ message: `Delete the category "${c.name}"? Its links are not deleted, only the folder.`, confirmLabel: "Delete" });
                      if (!ok) return;
                      await fetch(`/api/console/links/categories/${c.id}`, { method: "DELETE" });
                      onChanged();
                    }}
                    title="Delete"
                    aria-label={`Delete ${c.name}`}
                    className={iconBtn("hover:border-red-600! hover:text-red-600!")}
                  >
                    <IconTrash />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {renaming && (
        <CategoryRenameModal category={renaming} onClose={() => setRenaming(null)} onSaved={() => { setRenaming(null); onChanged(); }} />
      )}
    </div>
  );
}

function CategoryRenameModal({ category, onClose, onSaved }: { category: CategoryRow; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(category.name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/console/links/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not rename the category."); return; }
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConsoleModal title="Rename category" onClose={onClose} size="md">
      <div className="space-y-4">
        <label className="block">
          <span className="text-xs font-medium text-ink-soft">Category name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={`mt-1 ${inputClass}`} />
        </label>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-2 pt-1">
          <button onClick={save} disabled={busy || !name.trim()} className={primaryBtn}>{busy ? "Saving..." : "Save"}</button>
          <button onClick={onClose} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium transition-colors hover:border-ink">Cancel</button>
        </div>
      </div>
    </ConsoleModal>
  );
}

function CategoryDetailView({ categoryId, categories, base, onBack, onOpenCategory, onChanged, onEditLink, onAnalyticsLink, onMoveCategory, confirm }: {
  categoryId: number;
  categories: CategoryRow[] | null;
  base: string;
  onBack: () => void;
  onOpenCategory: (id: number) => void;
  onChanged: () => void;
  onEditLink: (l: LinkRow) => void;
  onAnalyticsLink: (id: number) => void;
  onMoveCategory: (l: LinkRow) => void;
  confirm: (o: { message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [data, setData] = useState<{ category: CategoryRow; links: LinkRow[]; analytics: LinkAnalytics & { link_count: number } } | null>(null);
  const [renaming, setRenaming] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/console/links/categories/${categoryId}`);
    if (res.ok) setData(await res.json());
  }, [categoryId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() sets state after the fetch resolves; this just kicks it off
    load();
  }, [load]);

  if (!data) return <p className="text-sm text-ink-soft">Loading...</p>;
  const { category, links, analytics } = data;

  return (
    <div>
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-ink">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Categories
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><IconFolder /> {category.name}</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setRenaming(true)} className="rounded-full border border-line px-4 py-2 text-sm font-medium transition-colors hover:border-ink">Rename</button>
          <button
            onClick={async () => {
              const ok = await confirm({ message: `Delete the category "${category.name}"? Its links are not deleted, only the folder.`, confirmLabel: "Delete" });
              if (!ok) return;
              await fetch(`/api/console/links/categories/${category.id}`, { method: "DELETE" });
              onBack();
              onChanged();
            }}
            className="rounded-full border border-line px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:border-red-600"
          >
            Delete category
          </button>
        </div>
      </div>

      <div className="mt-6">
        <LinksTab
          links={links}
          categories={categories}
          categoryContext={categoryId}
          base={base}
          onCreate={() => {}}
          onEdit={onEditLink}
          onAnalytics={onAnalyticsLink}
          onMoveCategory={(l) => onMoveCategory(l)}
          onOpenCategory={onOpenCategory}
          onChanged={() => { load(); onChanged(); }}
          confirm={confirm}
        />
      </div>

      <div className="mt-10">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-ink-soft">Category analytics</p>
        <div className="grid grid-cols-3 gap-3 sm:max-w-lg">
          <BigStat label="Links" value={analytics.link_count} />
          <BigStat label="Clicks (28 days)" value={analytics.clicks_28d} />
          <BigStat label="Clicks (all time)" value={analytics.total_clicks} />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Donut title="Clicks by country (28 days)" rows={analytics.by_country.map((c) => ({ label: c.country, value: c.clicks }))} />
          <Donut title="Clicks by source (28 days)" rows={analytics.by_source.map((s) => ({ label: s.source, value: s.clicks }))} />
        </div>
      </div>

      {renaming && (
        <CategoryRenameModal
          category={category}
          onClose={() => setRenaming(false)}
          onSaved={() => { setRenaming(false); load(); onChanged(); }}
        />
      )}
    </div>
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
