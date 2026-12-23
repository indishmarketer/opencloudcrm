"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ServerAdminNav from "@/components/servers/admin/ServerAdminNav";
import { ArrowDown, ArrowUp, ArrowUpRight, Check, ChevronDown, ChevronRight, GripVertical, Plus, Trash2 } from "lucide-react";
import { DEFAULT_SERVER_CONTENT, type ServerFinderContent } from "@/lib/servers/contentSchema";

const input = "w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-accent";

function formatSavedTime(iso: string | null): string {
  if (!iso) return "Not saved yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? "" : "s"} ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function ConsoleServerContent() {
  const [content, setContent] = useState<ServerFinderContent>(DEFAULT_SERVER_CONTENT);
  const [savedSnapshot, setSavedSnapshot] = useState<ServerFinderContent>(DEFAULT_SERVER_CONTENT);
  const [version, setVersion] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/console/servers/content", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        if (!controller.signal.aborted) {
          setContent(b.content);
          setSavedSnapshot(b.content);
          setVersion(b.version);
          setUpdatedAt(b.updated_at ?? null);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load content.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const isDirty = JSON.stringify(content) !== JSON.stringify(savedSnapshot);

  function faq(index: number, key: "question" | "answer", value: string) {
    setContent((old) => ({
      ...old,
      faqs: old.faqs.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  }

  function moveSection(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= content.sections.length) return;
    const copy = [...content.sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setContent({ ...content, sections: copy });
  }

  function moveFaq(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= content.faqs.length) return;
    const copy = [...content.faqs];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setContent({ ...content, faqs: copy });
    setOpenFaq(nextIdx);
  }

  async function save(event?: React.FormEvent) {
    if (event) event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const r = await fetch("/api/console/servers/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, version }),
      });
      const b = await r.json();
      if (!r.ok) throw Error(b.error);
      setVersion(b.version);
      setContent(b.content);
      setSavedSnapshot(b.content);
      setUpdatedAt(b.updated_at ?? new Date().toISOString());
      setMessage("Saved. Changes are live on /servers.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save content.");
    } finally {
      setSaving(false);
    }
  }

  const serpTitle = content.meta_title?.trim() || `${content.hero_title} | Indish Marketer`;
  const serpDesc = content.meta_description?.trim() || content.hero_description;
  const indexingOn = content.search_indexing !== false;

  return (
    <div className="space-y-6">
      <ServerAdminNav />

      <header>
        <h1 className="font-display text-3xl font-bold text-ink">Directory page</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Edit the main introduction, SEO snippet, optional information sections and FAQs. Providers and products come from your catalog.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <form onSubmit={save} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start">
        {/* Left CMS Column (~68%) */}
        <fieldset disabled={loading || saving} className="space-y-6">
          {/* Hero Copy Card */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-base font-bold text-ink">Hero Copy</h2>
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="server-hero-title" className="font-medium text-ink">
                    Main heading
                  </label>
                  <span className={content.hero_title.length > 60 ? "text-amber-700" : "text-ink-soft"}>
                    {content.hero_title.length} / 60
                  </span>
                </div>
                <input
                  id="server-hero-title"
                  required
                  maxLength={120}
                  value={content.hero_title}
                  onChange={(e) => setContent({ ...content, hero_title: e.target.value })}
                  className={`${input} mt-1.5`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="server-hero-desc" className="font-medium text-ink">
                    Short description
                  </label>
                  <span className={content.hero_description.length > 160 ? "text-amber-700" : "text-ink-soft"}>
                    {content.hero_description.length} / 160
                  </span>
                </div>
                <textarea
                  id="server-hero-desc"
                  required
                  rows={2}
                  maxLength={400}
                  value={content.hero_description}
                  onChange={(e) => setContent({ ...content, hero_description: e.target.value })}
                  className={`${input} mt-1.5`}
                />
              </div>
            </div>
          </section>

          {/* SEO & Search Preview Card */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-base font-bold text-ink">SEO &amp; Search Preview</h2>
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="server-meta-title" className="font-medium text-ink">
                    Meta Title
                  </label>
                  <span className={(content.meta_title || "").length > 60 ? "text-amber-700" : "text-ink-soft"}>
                    {(content.meta_title || "").length} / 60
                  </span>
                </div>
                <input
                  id="server-meta-title"
                  maxLength={120}
                  placeholder="Compare VPS, GPU & Cloud Servers: Hosting Directory"
                  value={content.meta_title ?? ""}
                  onChange={(e) => setContent({ ...content, meta_title: e.target.value })}
                  className={`${input} mt-1.5`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="server-meta-desc" className="font-medium text-ink">
                    Meta Description
                  </label>
                  <span className={(content.meta_description || "").length > 160 ? "text-amber-700" : "text-ink-soft"}>
                    {(content.meta_description || "").length} / 160
                  </span>
                </div>
                <textarea
                  id="server-meta-desc"
                  rows={2}
                  maxLength={300}
                  placeholder="Search and compare VPS, GPU and cloud hosting plans side by side..."
                  value={content.meta_description ?? ""}
                  onChange={(e) => setContent({ ...content, meta_description: e.target.value })}
                  className={`${input} mt-1.5`}
                />
              </div>

              <div className="rounded-xl border border-line bg-paper-soft/50 p-4">
                <p className="text-[11px] font-medium text-ink-soft">Search engine snippet preview</p>
                <p className="mt-1 text-xs text-ink-soft">/servers</p>
                <p className="mt-0.5 text-sm font-semibold text-[#1a0dab]">{serpTitle}</p>
                <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-ink-soft">{serpDesc}</p>
              </div>
            </div>
          </section>

          {/* Information Sections Card */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-ink">Information Sections</h2>
              <button
                type="button"
                disabled={content.sections.length >= 8}
                onClick={() => setContent({ ...content, sections: [...content.sections, { heading: "", body: "" }] })}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden /> Add section
              </button>
            </div>

            {content.sections.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-line bg-paper-soft/40 px-4 py-4 text-xs text-ink-soft">
                No optional sections yet. Add buying guides or explanatory notes below the plan grid.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {content.sections.map((section, i) => (
                  <div key={i} className="rounded-xl border border-line bg-paper-soft/30 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                        <GripVertical className="h-3.5 w-3.5" aria-hidden /> Section {i + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => moveSection(i, -1)}
                          aria-label="Move section up"
                          className="rounded border border-line bg-white p-1 text-ink-soft hover:text-ink disabled:opacity-40"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={i === content.sections.length - 1}
                          onClick={() => moveSection(i, 1)}
                          aria-label="Move section down"
                          className="rounded border border-line bg-white p-1 text-ink-soft hover:text-ink disabled:opacity-40"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setContent({ ...content, sections: content.sections.filter((_, n) => n !== i) })
                          }
                          aria-label="Remove section"
                          className="rounded border border-line bg-white p-1 text-red-600 hover:border-red-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      required
                      maxLength={160}
                      placeholder="Section heading"
                      value={section.heading}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          sections: content.sections.map((v, n) => (n === i ? { ...v, heading: e.target.value } : v)),
                        })
                      }
                      className={input}
                    />
                    <textarea
                      required
                      rows={4}
                      maxLength={6000}
                      placeholder="Section content..."
                      value={section.body}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          sections: content.sections.map((v, n) => (n === i ? { ...v, body: e.target.value } : v)),
                        })
                      }
                      className={input}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* FAQs Accordion Card */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-ink">
                Frequently Asked Questions ({content.faqs.length})
              </h2>
            </div>

            <div className="mt-4 space-y-2.5">
              {content.faqs.map((item, i) => {
                const isOpen = openFaq === i;
                return (
                  <div key={i} className="overflow-hidden rounded-xl border border-line bg-paper-soft/20">
                    <div className="flex items-center gap-2 px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : i)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-ink"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                        )}
                        <span className="truncate">
                          Question {i + 1}: {item.question || "Untitled question"}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => moveFaq(i, -1)}
                          aria-label={`Move question ${i + 1} up`}
                          className="rounded border border-line bg-white p-1 text-ink-soft hover:text-ink disabled:opacity-40"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={i === content.faqs.length - 1}
                          onClick={() => moveFaq(i, 1)}
                          aria-label={`Move question ${i + 1} down`}
                          className="rounded border border-line bg-white p-1 text-ink-soft hover:text-ink disabled:opacity-40"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setContent({ ...content, faqs: content.faqs.filter((_, index) => index !== i) })
                          }
                          aria-label={`Remove question ${i + 1}`}
                          className="rounded border border-line bg-white p-1 text-red-600 hover:border-red-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="space-y-3 border-t border-line bg-white p-4">
                        <input
                          required
                          maxLength={200}
                          placeholder="Question"
                          value={item.question}
                          onChange={(e) => faq(i, "question", e.target.value)}
                          className={input}
                        />
                        <textarea
                          required
                          rows={3}
                          maxLength={2000}
                          placeholder="Answer"
                          value={item.answer}
                          onChange={(e) => faq(i, "answer", e.target.value)}
                          className={input}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={content.faqs.length >= 12}
              onClick={() => {
                const nextIndex = content.faqs.length;
                setContent({ ...content, faqs: [...content.faqs, { question: "", answer: "" }] });
                setOpenFaq(nextIndex);
              }}
              className="mt-4 inline-flex items-center gap-1 rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Add FAQ
            </button>
          </section>
        </fieldset>

        {/* Right Sticky Sidebar (~32%) */}
        <aside className="space-y-5 lg:sticky lg:top-6">
          <section className="rounded-2xl border border-line bg-white p-5 shadow-xs">
            <h2 className="font-display text-sm font-bold text-ink">Publish &amp; Status</h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Live / Published
              </span>
              <span className="text-ink-soft">Last saved {formatSavedTime(updatedAt)}</span>
            </div>

            {isDirty && (
              <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                Unsaved edits in form
              </p>
            )}

            <div className="mt-4 space-y-2.5">
              <button
                type="submit"
                disabled={loading || saving}
                className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <Link
                href="/servers"
                target="_blank"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent"
              >
                Preview Live <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              <button
                type="button"
                disabled={!isDirty || saving}
                onClick={() => {
                  setContent(savedSnapshot);
                  setMessage("");
                }}
                className="w-full py-1.5 text-center text-xs font-medium text-ink-soft hover:text-ink disabled:opacity-40"
              >
                Discard draft
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-5 shadow-xs">
            <h2 className="font-display text-sm font-bold text-ink">Page Health Checklist</h2>
            <ul className="mt-3 space-y-2 text-xs text-ink-soft">
              <li className="flex items-center gap-2">
                <Check className={`h-3.5 w-3.5 ${content.hero_title.trim() ? "text-emerald-600" : "text-line"}`} />
                <span>Hero heading set</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className={`h-3.5 w-3.5 ${content.hero_description.trim() ? "text-emerald-600" : "text-line"}`} />
                <span>Short description set</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className={`h-3.5 w-3.5 ${content.meta_title?.trim() || content.meta_description?.trim() ? "text-emerald-600" : "text-amber-500"}`} />
                <span>SEO meta configured</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className={`h-3.5 w-3.5 ${content.faqs.length > 0 ? "text-emerald-600" : "text-line"}`} />
                <span>{content.faqs.length} FAQs active</span>
              </li>
            </ul>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-xs">
              <span className="font-medium text-ink">Search indexing</span>
              <button
                type="button"
                aria-pressed={indexingOn}
                onClick={() => setContent({ ...content, search_indexing: !indexingOn })}
                className="inline-flex items-center gap-2 font-medium text-ink-soft"
              >
                <span
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    indexingOn ? "bg-emerald-600" : "bg-line"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      indexingOn ? "translate-x-4" : "translate-x-1"
                    }`}
                  />
                </span>
                <span>{indexingOn ? "On" : "Off"}</span>
              </button>
            </div>
          </section>
        </aside>
      </form>
    </div>
  );
}
