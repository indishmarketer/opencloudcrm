"use client";

import { useId, useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import ConsoleModal from "@/components/ConsoleModal";
import MediaLibraryPicker from "@/components/MediaLibraryPicker";
import ServerProviderLogo from "@/components/servers/admin/ServerProviderLogo";
import ServerEditorialEditor from "@/components/servers/admin/ServerEditorialEditor";
import { editorialSchema, type Editorial } from "@/lib/servers/editorial";
import { serverSlug, type Catalog, type ServerEntity, type Provider, type Plan, type Offer, type Pricing } from "@/lib/servers/schemas";

export type CatalogRow = Provider | Plan | Offer;
type Values = Record<string, string | boolean>;
type Field = { key: string; label: string; hint?: string; options?: { value: string; label: string }[]; area?: boolean; required?: boolean; disabled?: boolean; numeric?: boolean };
const options = (items: string[]) => items.map((value) => ({ value, label: value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()) }));
const inputClass = "w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-60";

function EditorField({ field, value, set }: { field: Field; value: string; set: (value: string) => void }) {
  const id = useId();
  return <div className={field.area ? "sm:col-span-2" : ""}>
    <label id={`${id}-label`} htmlFor={field.options ? undefined : id} className="mb-1.5 block text-sm font-medium">{field.label}{field.required ? " *" : ""}</label>
    {field.options ? <div role="group" aria-labelledby={`${id}-label`}><BrandSelect value={value} onChange={set} options={field.options} disabled={field.disabled} ariaLabel={field.label} placeholder={`Choose ${field.label.toLowerCase()}`} searchable={field.options.length > 10} /></div>
      : field.area ? <textarea id={id} value={value} onChange={(e) => set(e.target.value)} rows={3} maxLength={20000} disabled={field.disabled} className={inputClass} />
        : <input id={id} value={value} onChange={(e) => set(e.target.value)} required={field.required} disabled={field.disabled} inputMode={field.numeric ? "decimal" : undefined} maxLength={field.numeric ? 30 : 2000} className={inputClass} />}
    {field.hint && <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{field.hint}</p>}
  </div>;
}

const blankPricing: Pricing = {
  schema_version: 1, currency: "USD", amount: null, billing_unit: "month", price_scope: "instance",
  renewal_amount: null, upfront_amount: null, commitment_months: null, monthly_cap: null,
  setup_fee: null, storage_gb_month: null, transfer_gb: null, ipv4_month: null, backup_month: null,
  included_transfer_gb: null, tax_basis: "unknown", completeness: "partial", notes: "",
};

function initialValues(entity: ServerEntity, row: CatalogRow | null, parentId?: number): Values {
  const defaults: Record<string, unknown> = entity === "providers" ? {
    name: "", slug: "", url: "", reference_url: "", logo_url: "", affiliate_approved: false, description: "", status: "draft",
  } : entity === "plans" ? {
    provider_id: parentId ?? "", name: "", slug: "", category: "vps", description: "", search_keywords: "", vcpu: "", ram_gb: "", storage_gb: "",
    storage_type: "unknown", architecture: "unknown", cpu_allocation: "unknown", management: "unknown",
    gpu_model: "", gpu_count: "", vram_gb: "", status: "draft",
  } : {
    plan_id: parentId ?? "", name: "", region: "", country_code: "", rental_type: "on_demand", availability: "unknown", status: "draft",
    source_url: "", source_note: "", verify_now: false, verification_note: "",
  };
  const merged: Record<string, unknown> = { ...defaults, ...row };
  const result = Object.fromEntries(Object.keys(defaults).map((key) => [key, typeof merged[key] === "boolean" ? merged[key] : String(merged[key] ?? "")])) as Values;
  if (entity === "offers") {
    const price = row && "pricing" in row ? row.pricing : blankPricing;
    for (const [key, value] of Object.entries(price)) result[`price_${key}`] = String(value ?? "");
    result.verify_now = false;
    result.verification_note = "";
  }
  return result;
}

export default function ServerCatalogEditor({ entity, row, parentId, catalog, isOwner, onClose, onSaved }: {
  entity: ServerEntity; row: CatalogRow | null; parentId?: number; catalog: Catalog; isOwner: boolean;
  onClose: () => void; onSaved: () => Promise<void>;
}) {
  const [values, setValues] = useState<Values>(() => initialValues(entity, row, parentId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [logoPicker, setLogoPicker] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [content, setContent] = useState<Editorial>(() => {
    const parsed=editorialSchema.parse(row && "content" in row ? row.content : {});
    return {...parsed,summary:parsed.summary || (row && "description" in row ? row.description.slice(0,400) : "")};
  });
  const set = (key: string, value: string | boolean) => setValues((current) => {
    const next = { ...current, [key]: value };
    if (key === "name" && entity !== "offers" && !row && (!current.slug || current.slug === serverSlug(String(current.name)))) next.slug = serverSlug(String(value));
    if (key === "category" && value !== "gpu") { next.gpu_model = ""; next.gpu_count = ""; next.vram_gb = ""; }
    return next;
  });
  const field = (config: Field) => <EditorField key={config.key} field={config} value={String(values[config.key] ?? "")} set={(value) => set(config.key, value)} />;
  const group = (title: string, description: string, fields: Field[]) => <section className="space-y-4 border-t border-line pt-5">
    <div><h4 className="font-display font-semibold">{title}</h4><p className="mt-1 text-sm text-ink-soft">{description}</p></div>
    <div className="grid gap-4 sm:grid-cols-2">{fields.filter(f=>title!=="Server specifications" || !["architecture","cpu_allocation"].includes(f.key)).map(field)}</div>
    {title === "Server specifications" && <details><summary className="cursor-pointer text-xs text-ink-soft">Advanced hardware details</summary><div className="mt-4 grid gap-4 sm:grid-cols-2">{fields.filter(f=>["architecture","cpu_allocation"].includes(f.key)).map(field)}</div></details>}
  </section>;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (logoBusy || saving) return; setSaving(true); setError("");
    const payload: Record<string, unknown> = {};
    if (entity !== "offers") payload.content = content;
    for (const [key, value] of Object.entries(values)) if (!key.startsWith("price_")) payload[key] = value;
    if (entity === "offers") payload.pricing = Object.fromEntries(Object.keys(blankPricing).map((key) => [key, key === "schema_version" ? 1 : values[`price_${key}`]]));
    if (row) payload.version = row.version;
    try {
      const response = await fetch(`/api/console/servers/${entity}${row ? `/${row.id}` : ""}`, {
        method: row ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save this record.");
      await onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not save. Please try again."); }
    finally { setSaving(false); }
  }

  const singular = entity === "providers" ? "provider" : entity === "plans" ? "product" : "offer";
  return <ConsoleModal title={`${row ? "Edit" : "Add"} ${singular}`} size="lg" onClose={() => { if (!saving && !logoPicker && !logoBusy && !mediaOpen) onClose(); }} closeOnEscape={!saving && !logoPicker && !logoBusy && !mediaOpen}>
    <form onSubmit={submit} className="mt-5 space-y-6">
      <p className="rounded-xl bg-paper-soft p-3 text-sm text-ink-soft">Start with a draft. Fields marked * are required to save; you can complete specifications and affiliate details later. Archiving preserves history.</p>
      <fieldset disabled={saving || logoBusy} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {field({ key: "name", label: "Name", required: true })}
          {field({ key: "status", label: "Status", options: options(["draft", "published", "archived"]) })}
          {entity !== "offers" && field({ key: "slug", label: "URL slug", required: true, hint: "Generated from the name. Use lowercase letters, numbers, and hyphens." })}
          {entity === "plans" && field({ key: "provider_id", label: "Provider", disabled: !!row, options: catalog.providers.map((p) => ({ value: String(p.id), label: `${p.name} · ${p.status}` })), hint: "A saved plan stays with its original provider." })}
          {entity === "offers" && field({ key: "plan_id", label: "Plan", disabled: !!row, options: catalog.plans.map((p) => ({ value: String(p.id), label: `${p.provider_name} / ${p.name} · ${p.category.toUpperCase()}` })), hint: "A saved offer stays with its original plan." })}
        </div>

        {entity === "providers" && <>
          {group("Destination", "One URL for visitor clicks. Use your referral link, affiliate link, or another destination you choose.", [
            { key: "url", label: "URL", disabled: !isOwner, hint: isOwner ? "Your complete HTTPS destination, including any referral parameters." : "Only the owner can change the destination." },
          ])}
          <ServerProviderLogo name={String(values.name)} url={String(values.logo_url)} referenceUrl={String(values.reference_url)} onReference={(value) => set("reference_url", value)} onLogo={(url) => set("logo_url", url)} onBrowse={() => setLogoPicker(true)} onBusy={setLogoBusy} />
          <label className="flex items-start gap-3 rounded-xl border border-line p-4 text-sm"><input type="checkbox" checked={Boolean(values.affiliate_approved)} disabled={!isOwner} onChange={(e) => set("affiliate_approved", e.target.checked)} className="mt-1" /><span>Affiliate relationship approved<span className="mt-1 block text-xs text-ink-soft">Confirm only after the provider approves your participation. Drafts do not need approval.</span></span></label>
        </>}

        {entity === "plans" && <>
          {field({ key: "search_keywords", label: "Alternate names and search terms", hint: "Comma-separated. For example: KVM2, KVM 2, VPS KVM 2. Create separate plans for KVM 1 and KVM 2 under the same provider." })}
          {group("Server specifications", "Leave unknown numbers blank. Unknown values remain labeled and will not qualify for strict hardware searches.", [
            { key: "category", label: "Server category", options: [{ value: "vps", label: "VPS" }, { value: "gpu", label: "GPU server" }, { value: "cloud", label: "Cloud application hosting" }] },
            { key: "management", label: "Management", options: options(["unknown", "self_managed", "managed"]) },
            { key: "vcpu", label: "vCPU count", numeric: true }, { key: "ram_gb", label: "System RAM (GB)", numeric: true },
            { key: "storage_gb", label: "Included storage (GB)", numeric: true }, { key: "storage_type", label: "Storage type", options: options(["unknown", "nvme", "ssd", "hdd"]) },
            { key: "architecture", label: "CPU architecture", options: options(["unknown", "x86_64", "arm64"]) },
            { key: "cpu_allocation", label: "CPU allocation", options: options(["unknown", "shared", "dedicated"]) },
          ])}
          {values.category === "gpu" && group("GPU hardware", "VRAM is per GPU. Multiple cards do not automatically provide one shared memory pool.", [
            { key: "gpu_model", label: "GPU model / variant", hint: "For example, NVIDIA A100 80GB SXM." },
            { key: "gpu_count", label: "GPU count", numeric: true }, { key: "vram_gb", label: "VRAM per GPU (GB)", numeric: true },
          ])}
        </>}

        {entity === "offers" && <>
          {group("Location and rental", "An offer describes one region and billing configuration for a plan.", [
            { key: "region", label: "Region / data center", required: true, hint: "For example, Frankfurt, Germany. Enter Unknown if the provider does not say." },
            { key: "country_code", label: "Country code", hint: "Optional two-letter uppercase code, such as DE or US." },
            { key: "rental_type", label: "Rental type", options: options(["on_demand", "interruptible"]) },
            { key: "availability", label: "Observed availability", options: options(["unknown", "available", "unavailable"]), hint: "Changing this records a new observation time. It does not reserve capacity." },
          ])}
          {group("Base pricing", "Amounts stay in their original currency. The public finder uses these rates and additional charges to calculate scenario estimates.", [
            { key: "price_currency", label: "Currency", required: true, hint: "Three-letter uppercase code: USD, EUR, INR, etc." },
            { key: "price_amount", label: "Base amount", numeric: true, hint: "Blank means unknown. Enter 0 only for a confirmed zero charge." },
            { key: "price_billing_unit", label: "Billing unit", options: options(["month", "hour"]) },
            { key: "price_price_scope", label: "Price applies to", options: [{ value: "instance", label: "Entire instance" }, { value: "gpu", label: "Each GPU" }] },
            { key: "price_tax_basis", label: "Taxes", options: options(["unknown", "excluded", "included"]) },
            { key: "price_completeness", label: "Billing information", options: [{ value: "partial", label: "Partial — some charges may be unknown" }, { value: "complete", label: "Complete — all applicable charges recorded" }] },
          ])}
          <details className="rounded-xl border border-line p-4"><summary className="cursor-pointer text-sm font-semibold">Commitment, renewals, and additional charges</summary><div className="mt-4 grid gap-4 sm:grid-cols-2">{[
            { key: "price_upfront_amount", label: "Base compute payment upfront", hint: "Before setup and selected extras; uses the same per-instance or per-GPU scope as the base rate." },
            { key: "price_commitment_months", label: "Commitment (months)" },
            { key: "price_renewal_amount", label: "Renewal amount per billing unit" },
            { key: "price_monthly_cap", label: "Monthly compute cap (hourly billing)", hint: "Same per-instance or per-GPU scope as the base rate." },
            { key: "price_setup_fee", label: "One-time setup fee" },
            { key: "price_storage_gb_month", label: "Extra storage per GB / month" },
            { key: "price_transfer_gb", label: "Transfer overage per GB" },
            { key: "price_included_transfer_gb", label: "Included transfer per month (GB)" },
            { key: "price_ipv4_month", label: "IPv4 per month" },
            { key: "price_backup_month", label: "Backups per month" },
          ].map((config) => field({ ...config, numeric: true }))}</div></details>
          <div className="grid gap-4 sm:grid-cols-2">{field({ key: "price_notes", label: "Billing notes and limitations", area: true, hint: "Document retained storage, minimum charges, transfer direction, promotional eligibility, or terms not covered by the fields above. Leave billing information Partial when costs cannot be fully represented." })}</div>
          {group("Price source", "Saving a changed price or source creates an unverified observation unless you explicitly verify it below.", [
            { key: "source_url", label: "Official pricing source URL", hint: "Public HTTPS page you checked; separate from your affiliate URL." },
            { key: "source_note", label: "Source notes", area: true },
          ])}
          <div className="space-y-4 rounded-xl border border-line p-4">
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={Boolean(values.verify_now)} onChange={(e) => set("verify_now", e.target.checked)} className="mt-1" /><span>I checked this price against the source now<span className="mt-1 block text-xs text-ink-soft">Records your identity and the current time. Manual checks remain fresh for seven days; accepted imports use their recorded freshness deadline.</span></span></label>
            {values.verify_now && field({ key: "verification_note", label: "What did you verify?", area: true, required: true, hint: "For example: checked Frankfurt hourly rate, currency, storage terms, and renewal conditions on the pricing page." })}
          </div>
        </>}
        {entity !== "offers" && <ServerEditorialEditor value={content} onChange={setContent} product={entity === "plans"} onMedia={setMediaOpen} />}
      </fieldset>
      {entity === "offers" && <p className="text-xs leading-relaxed text-ink-soft">Changing or verifying a manual price pauses automatic updates for a linked offer. Re-enable its mapping in Pricing connections only when you want imports to take over again.</p>}
      {error && <p role="alert" className="whitespace-pre-line rounded-xl border border-red-500/30 bg-paper-soft p-3 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><p className="text-xs text-ink-soft">Published products with approved providers appear in the directory. Pricing is optional.</p><div className="flex gap-2"><button type="button" disabled={saving || logoBusy} onClick={onClose} className="rounded-lg border border-line px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving || logoBusy} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-on disabled:opacity-50">{saving ? "Saving…" : `Save ${singular}`}</button></div></div>
    </form>
    {logoPicker && <MediaLibraryPicker onSelect={(url) => { set("logo_url", url); setLogoPicker(false); }} onClose={() => setLogoPicker(false)} />}
  </ConsoleModal>;
}
