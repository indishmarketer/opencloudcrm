"use client";

import { useState } from "react";
import ConsoleModal from "@/components/ConsoleModal";
import { useConfirm } from "@/components/ConfirmDialog";
import MediaLibraryPicker from "@/components/MediaLibraryPicker";
import type { CtaBlock, CtaButton } from "@/lib/blogCtaBlocks";

const blankButton: CtaButton = {
  label: "", href: "", iconUrl: "", style: "gradient",
  colorFrom: "#7c3aed", colorTo: "#4c1d95", borderColor: "#2563eb", textColor: "#1b1a17",
};
const blank = {
  id: null as string | null,
  name: "", headingPlain: "", headingAccent: "", subheading: "", disclosure: "",
  buttons: [{ ...blankButton }, { ...blankButton, style: "outline" as const }],
};
const field = "w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-ink";
const colorField = "h-10 w-16 rounded-lg border border-line bg-paper p-1";

export default function ConsoleBlogCtaBlocks({ initial }: { initial: CtaBlock[] }) {
  const [blocks, setBlocks] = useState(initial);
  const [form, setForm] = useState(blank);
  const [modalOpen, setModalOpen] = useState(false);
  const [picker, setPicker] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { confirm, dialog } = useConfirm();

  function closeModal() {
    if (busy) return;
    setModalOpen(false);
    setForm(blank);
    setError("");
  }
  function add() {
    setForm(blank);
    setError("");
    setModalOpen(true);
  }
  function edit(block: CtaBlock) {
    const buttons = [block.buttons[0] || blankButton, block.buttons[1] || { ...blankButton, style: "outline" as const }];
    setForm({ id: block.id, name: block.name, headingPlain: block.headingPlain, headingAccent: block.headingAccent, subheading: block.subheading, disclosure: block.disclosure, buttons });
    setError("");
    setModalOpen(true);
  }
  function setButton(index: number, patch: Partial<CtaButton>) {
    setForm((current) => ({ ...current, buttons: current.buttons.map((b, i) => (i === index ? { ...b, ...patch } : b)) }));
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const payload = {
        name: form.name, headingPlain: form.headingPlain, headingAccent: form.headingAccent,
        subheading: form.subheading, disclosure: form.disclosure,
        buttons: form.buttons.filter((b) => b.label.trim() || b.href.trim()),
      };
      const response = await fetch(form.id ? `/api/v1/cta-blocks/${form.id}` : "/api/v1/cta-blocks", {
        method: form.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save this CTA block.");
      setBlocks((current) => form.id ? current.map((item) => item.id === form.id ? body.ctaBlock : item) : [body.ctaBlock, ...current]);
      setModalOpen(false);
      setForm(blank);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this CTA block."); }
    finally { setBusy(false); }
  }
  async function remove(block: CtaBlock) {
    const ok = await confirm({ message: `Delete “${block.name}”? Any post still embedding it will show nothing in its place.`, confirmLabel: "Delete" });
    if (!ok) return;
    const response = await fetch(`/api/v1/cta-blocks/${block.id}`, { method: "DELETE" });
    const body = await response.json();
    if (!response.ok) { setError(body.error || "Could not delete this CTA block."); return; }
    setBlocks((current) => current.filter((item) => item.id !== block.id));
    if (form.id === block.id) closeModal();
  }
  async function copyPlaceholder(block: CtaBlock) {
    try {
      await navigator.clipboard.writeText(`<div data-cta-block="${block.id}"></div>`);
    } catch {
      // clipboard API unavailable -- the id is still visible on the card
    }
  }

  return <div className="space-y-5">
    {dialog}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-display text-xl font-semibold">CTA blocks</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {blocks.length} {blocks.length === 1 ? "block" : "blocks"} — paste <code className="rounded bg-ink/5 px-1">{'<div data-cta-block="ID"></div>'}</code> into a post's HTML to embed one.
        </p>
      </div>
      <button type="button" onClick={add} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper">Add CTA block</button>
    </div>

    {error && !modalOpen && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {blocks.length === 0 ? (
      <p className="rounded-xl border border-line p-6 text-sm text-ink-soft">No CTA blocks yet. Add one to reuse a dual-button call-to-action across your posts.</p>
    ) : (
      <section className="space-y-3" aria-label="Blog CTA blocks">
        {blocks.map((block) => (
          <article key={block.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-paper p-4">
            <div className="min-w-0 flex-1">
              <h3 className="font-medium">{block.name}</h3>
              <p className="mt-1 line-clamp-1 text-sm text-ink-soft">{block.headingPlain} {block.headingAccent}</p>
              <p className="mt-1 text-xs text-ink-soft">{block.buttons.length} button{block.buttons.length === 1 ? "" : "s"} · id: {block.id}</p>
            </div>
            <button type="button" onClick={() => void copyPlaceholder(block)} className="rounded-full border border-line px-4 py-2 text-sm">Copy embed tag</button>
            <button type="button" onClick={() => edit(block)} className="rounded-full border border-line px-4 py-2 text-sm">Edit</button>
            <button type="button" onClick={() => void remove(block)} className="rounded-full border border-red-200 px-4 py-2 text-sm text-red-700">Delete</button>
          </article>
        ))}
      </section>
    )}

    {modalOpen && <ConsoleModal title={form.id ? "Edit CTA block" : "Add CTA block"} onClose={closeModal} wide closeOnEscape={false}>
      <form onSubmit={save} className="space-y-5">
        <label className="grid gap-1.5 text-sm font-medium">Internal name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} placeholder="e.g. VPS referral CTA" /></label>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">Heading<input value={form.headingPlain} onChange={(e) => setForm({ ...form, headingPlain: e.target.value })} className={field} placeholder="Want to run this on" /></label>
          <label className="grid gap-1.5 text-sm font-medium">Heading accent (underlined phrase)<input value={form.headingAccent} onChange={(e) => setForm({ ...form, headingAccent: e.target.value })} className={field} placeholder="your own VPS?" /></label>
        </div>
        <label className="grid gap-1.5 text-sm font-medium">Subheading<input value={form.subheading} onChange={(e) => setForm({ ...form, subheading: e.target.value })} className={field} /></label>
        <label className="grid gap-1.5 text-sm font-medium">Disclosure text<input value={form.disclosure} onChange={(e) => setForm({ ...form, disclosure: e.target.value })} className={field} placeholder="Referral links. I may earn a commission if you sign up, at no extra cost to you." /></label>

        {form.buttons.map((button, index) => (
          <fieldset key={index} className="space-y-3 rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-medium">Button {index + 1}</legend>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm">Label<input value={button.label} onChange={(e) => setButton(index, { label: e.target.value })} className={field} /></label>
              <label className="grid gap-1.5 text-sm">Link<input value={button.href} onChange={(e) => setButton(index, { href: e.target.value })} className={field} /></label>
            </div>
            <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
              <label className="grid gap-1.5 text-sm">Icon URL<input value={button.iconUrl} onChange={(e) => setButton(index, { iconUrl: e.target.value })} className={field} /></label>
              <button type="button" onClick={() => setPicker(index)} className="h-10 self-end rounded-full border border-line px-4 text-sm font-medium hover:border-ink">Choose from media</button>
              {button.iconUrl && <img src={button.iconUrl} alt="" className="h-10 w-10 self-end rounded-md border border-line object-contain" />}
            </div>
            <div className="grid gap-3 md:grid-cols-[auto_1fr]">
              <label className="grid gap-1.5 text-sm">Style
                <select value={button.style} onChange={(e) => setButton(index, { style: e.target.value as CtaButton["style"] })} className={field}>
                  <option value="gradient">Gradient pill</option>
                  <option value="outline">Outline pill</option>
                </select>
              </label>
              {button.style === "gradient" ? (
                <div className="flex items-end gap-3">
                  <label className="grid gap-1.5 text-sm">From<input type="color" value={button.colorFrom} onChange={(e) => setButton(index, { colorFrom: e.target.value })} className={colorField} /></label>
                  <label className="grid gap-1.5 text-sm">To<input type="color" value={button.colorTo} onChange={(e) => setButton(index, { colorTo: e.target.value })} className={colorField} /></label>
                </div>
              ) : (
                <div className="flex items-end gap-3">
                  <label className="grid gap-1.5 text-sm">Border<input type="color" value={button.borderColor} onChange={(e) => setButton(index, { borderColor: e.target.value })} className={colorField} /></label>
                  <label className="grid gap-1.5 text-sm">Text<input type="color" value={button.textColor} onChange={(e) => setButton(index, { textColor: e.target.value })} className={colorField} /></label>
                </div>
              )}
            </div>
          </fieldset>
        ))}

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50">{busy ? "Saving…" : form.id ? "Save CTA block" : "Create CTA block"}</button>
      </form>
    </ConsoleModal>}
    {picker !== null && <MediaLibraryPicker onSelect={(url) => { setButton(picker, { iconUrl: url }); setPicker(null); }} onClose={() => setPicker(null)} />}
  </div>;
}
