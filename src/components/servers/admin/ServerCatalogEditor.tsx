"use client";

import { useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import ConsoleModal from "@/components/ConsoleModal";
import MediaLibraryPicker from "@/components/MediaLibraryPicker";
import ServerProviderLogo from "@/components/servers/admin/ServerProviderLogo";
import ServerEditorialEditor from "@/components/servers/admin/ServerEditorialEditor";
import { editorialSchema, CATEGORY_LABELS } from "@/lib/servers/editorial";
import { serverSlug, type Catalog, type Provider, type Plan } from "@/lib/servers/schemas";

export type CatalogRow = Provider | Plan;

const input =
  "mt-1.5 block w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent";

export default function ServerCatalogEditor({
  entity,
  row,
  parentId,
  catalog,
  isOwner,
  onClose,
  onSaved,
  standalone = false,
}: {
  entity: "providers" | "plans";
  row: CatalogRow | null;
  parentId?: number;
  catalog: Catalog;
  isOwner: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
  standalone?: boolean;
}) {
  const [value, setValue] = useState<Record<string, string | boolean>>(() => {
    const defaults =
      entity === "providers"
        ? {
            name: "",
            slug: "",
            url: "",
            reference_url: "",
            logo_url: "",
            affiliate_approved: false,
            description: "",
            status: "draft",
          }
        : {
            url: "",
            provider_id: parentId ?? "",
            name: "",
            slug: "",
            category: "vps",
            description: "",
            search_keywords: "",
            vcpu: "",
            ram_gb: "",
            storage_gb: "",
            storage_type: "unknown",
            architecture: "unknown",
            cpu_allocation: "unknown",
            management: "unknown",
            gpu_model: "",
            gpu_count: "",
            vram_gb: "",
            status: "draft",
          };
    const merged = { ...defaults, ...row } as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(defaults).map((key) => [
        key,
        key === "search_keywords" && Array.isArray(merged[key])
          ? (merged[key] as string[]).join(", ")
          : typeof merged[key] === "boolean"
            ? merged[key]
            : String(merged[key] ?? ""),
      ]),
    );
  });

  const [content, setContent] = useState(() => {
    const parsed = editorialSchema.parse(row?.content ?? {});
    return { ...parsed, summary: parsed.summary || row?.description.slice(0, 400) || "" };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logoPicker, setLogoPicker] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);

  const product = entity === "plans";
  const label = product ? "plan" : "provider";

  function set(key: string, next: string | boolean) {
    setValue((old) => {
      const result = { ...old, [key]: next };
      if (key === "name" && !row && (!old.slug || old.slug === serverSlug(String(old.name)))) {
        result.slug = serverSlug(String(next));
      }
      if (key === "category" && next !== "gpu") {
        result.gpu_model = "";
        result.gpu_count = "";
        result.vram_gb = "";
      }
      return result;
    });
  }

  const field = (key: string, title: string, hint?: string) => (
    <label className="block text-sm font-medium text-ink" key={key}>
      {title}
      <input
        className={input}
        value={String(value[key] ?? "")}
        onChange={(e) => set(key, e.target.value)}
        required={key === "name" || key === "slug"}
      />
      {hint && <span className="mt-1 block text-xs font-normal text-ink-soft">{hint}</span>}
    </label>
  );

  const select = (key: string, title: string, options: { value: string; label: string }[]) => (
    <div className="text-sm font-medium text-ink" key={key}>
      <p className="mb-1.5">{title}</p>
      <BrandSelect value={String(value[key])} onChange={(v) => set(key, v)} options={options} />
    </div>
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/console/servers/${entity}${row ? `/${row.id}` : ""}`, {
        method: row ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...value, content, ...(row ? { version: row.version } : {}) }),
      });
      const body = await response.json();
      if (!response.ok) throw Error(body.error);
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  const children = (
    <>
      <form onSubmit={save} className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">
              {row ? "Edit" : "Add"} {label}
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              {product
                ? "Configure specs, verified pricing, editorial highlights, and visibility."
                : "Set provider details, logo, affiliate URL, and buying guidance."}
            </p>
          </div>
          <button
            disabled={busy || logoBusy}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Saving…" : `Save ${label}`}
          </button>
        </header>

        <fieldset disabled={busy || logoBusy} className="space-y-6">
          {/* Identity & Visibility Card */}
          <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-5">
            <h2 className="font-display text-base font-bold text-ink">Identity &amp; URL</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {field("name", "Name")}
              {select("status", "Visibility", [
                { value: "draft", label: "Draft" },
                { value: "published", label: "Published" },
                { value: "archived", label: "Archived" },
              ])}
              {product &&
                !row &&
                select(
                  "provider_id",
                  "Provider",
                  catalog.providers.map((p) => ({ value: String(p.id), label: p.name })),
                )}
              {product &&
                select(
                  "category",
                  "Category",
                  Object.entries(CATEGORY_LABELS).map(([val, lbl]) => ({ value: val, label: lbl })),
                )}
              {field(
                "slug",
                "URL slug",
                "Generated from the name. Changing this updates the public URL.",
              )}
              {product && (
                <label className="block text-sm font-medium text-ink">
                  Product destination URL
                  <input
                    type="url"
                    className={input}
                    value={String(value.url ?? "")}
                    disabled={!isOwner}
                    onChange={(e) => set("url", e.target.value)}
                  />
                  <span className="mt-1 block text-xs font-normal text-ink-soft">
                    Optional override URL. Leave blank to inherit the provider affiliate link.
                  </span>
                </label>
              )}
            </div>
          </section>

          {!product && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-5">
              <h2 className="font-display text-base font-bold text-ink">Provider Links &amp; Logo</h2>
              <label className="block text-sm font-medium text-ink">
                Destination URL
                <input
                  type="url"
                  className={input}
                  value={String(value.url)}
                  disabled={!isOwner}
                  onChange={(e) => set("url", e.target.value)}
                />
                <span className="mt-1 block text-xs font-normal text-ink-soft">
                  Visitors open this affiliate or referral link when clicking Visit Provider.
                </span>
              </label>
              <ServerProviderLogo
                name={String(value.name)}
                url={String(value.logo_url)}
                referenceUrl={String(value.reference_url)}
                onReference={(v) => set("reference_url", v)}
                onLogo={(v) => set("logo_url", v)}
                onBrowse={() => setLogoPicker(true)}
                onBusy={setLogoBusy}
              />
              <label className="flex items-center gap-3 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={!!value.affiliate_approved}
                  disabled={!isOwner}
                  onChange={(e) => set("affiliate_approved", e.target.checked)}
                />
                Affiliate relationship approved
              </label>
            </section>
          )}

          {product && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-5">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Hardware Specifications &amp; Search Terms
                </h2>
                <p className="mt-1 text-xs text-ink-soft">
                  Fixed catalog specs used for filters, sorting, and comparison tables. Leave unknown values blank.
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {field("vcpu", "vCPU count")}
                {field("ram_gb", "RAM (GB)")}
                {field("storage_gb", "Storage (GB)")}
                {select(
                  "management",
                  "Management",
                  ["unknown", "self_managed", "managed"].map((v) => ({
                    value: v,
                    label: v.replaceAll("_", " "),
                  })),
                )}
                {select(
                  "storage_type",
                  "Storage type",
                  ["unknown", "nvme", "ssd", "hdd"].map((v) => ({
                    value: v,
                    label: v.toUpperCase(),
                  })),
                )}
                {select(
                  "architecture",
                  "Architecture",
                  ["unknown", "x86_64", "arm64"].map((v) => ({ value: v, label: v })),
                )}
                {select(
                  "cpu_allocation",
                  "CPU allocation",
                  ["unknown", "shared", "dedicated"].map((v) => ({ value: v, label: v })),
                )}
                {value.category === "gpu" && (
                  <>
                    {field("gpu_model", "GPU model")}
                    {field("gpu_count", "GPU count")}
                    {field("vram_gb", "VRAM per GPU (GB)")}
                  </>
                )}
                <div className="sm:col-span-2">
                  {field(
                    "search_keywords",
                    "Alternate search keywords",
                    "Comma-separated aliases such as KVM1, VPS KVM 1.",
                  )}
                </div>
              </div>
            </section>
          )}

          <ServerEditorialEditor value={content} onChange={setContent} product={product} />
        </fieldset>

        {error && (
          <p role="alert" className="whitespace-pre-line rounded-xl border border-red-500/30 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        <footer className="flex justify-end gap-3 border-t border-line pt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy || logoBusy}
            className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent"
          >
            Back to providers
          </button>
          <button
            disabled={busy || logoBusy}
            className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Saving…" : `Save ${label}`}
          </button>
        </footer>
      </form>
      {logoPicker && (
        <MediaLibraryPicker
          onSelect={(url) => {
            set("logo_url", url);
            setLogoPicker(false);
          }}
          onClose={() => setLogoPicker(false)}
        />
      )}
    </>
  );

  return standalone ? (
    <section>{children}</section>
  ) : (
    <ConsoleModal
      title={`${row ? "Edit" : "Add"} ${label}`}
      size="lg"
      onClose={() => {
        if (!busy && !logoBusy && !logoPicker) onClose();
      }}
      closeOnEscape={!busy && !logoBusy && !logoPicker}
    >
      {children}
    </ConsoleModal>
  );
}
