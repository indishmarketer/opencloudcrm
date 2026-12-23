"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import BrandSelect from "@/components/BrandSelect";
import type { Editorial } from "@/lib/servers/editorial";

const input =
  "mt-1.5 block w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent";

export default function ServerEditorialEditor({
  value,
  onChange,
  product,
}: {
  value: Editorial;
  onChange: (value: Editorial) => void;
  product: boolean;
}) {
  const [tags, setTags] = useState(() => value.tags.join(", "));
  const [bestFor, setBestFor] = useState(() => value.best_for.join(", "));
  const [limitations, setLimitations] = useState(() => value.limitations.join(", "));
  const [pros, setPros] = useState(() => value.pros.join(", "));
  const [cons, setCons] = useState(() => value.cons.join(", "));
  const [regions, setRegions] = useState(() => value.regions.join(", "));

  const patch = (data: Partial<Editorial>) => onChange({ ...value, ...data });
  const price = value.manual_price;
  const list = (s: string) =>
    s
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Overview & Positioning Card */}
      <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-5">
        <h2 className="font-display text-base font-bold text-ink">
          {product ? "Overview, Ratings & Positioning" : "Overview & Coverage"}
        </h2>

        <label className="block text-sm font-medium text-ink">
          Short introduction
          <textarea
            className={input}
            rows={2}
            maxLength={400}
            value={value.summary}
            onChange={(e) => patch({ summary: e.target.value })}
          />
        </label>

        {product && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-ink">
                Editorial score (1.0 - 5.0, optional)
                <input
                  className={input}
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  value={value.rating ?? ""}
                  onChange={(e) => patch({ rating: e.target.value ? Number(e.target.value) : null })}
                />
                <span className="mt-1 block text-xs font-normal text-ink-soft">
                  Shown visually only; never exposed as customer review aggregate markup.
                </span>
              </label>

              <label className="block text-sm font-medium text-ink">
                Use cases (comma-separated)
                <input
                  className={input}
                  value={tags}
                  placeholder="CRM, n8n, development"
                  onChange={(e) => {
                    setTags(e.target.value);
                    patch({ tags: list(e.target.value) });
                  }}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-ink">
                Best for (comma-separated)
                <textarea
                  className={input}
                  rows={2}
                  value={bestFor}
                  placeholder="Lightweight web apps, Personal development"
                  onChange={(e) => {
                    setBestFor(e.target.value);
                    patch({ best_for: list(e.target.value) });
                  }}
                />
              </label>
              <label className="block text-sm font-medium text-ink">
                Limitations (comma-separated)
                <textarea
                  className={input}
                  rows={2}
                  value={limitations}
                  placeholder="Unsuitable for high-traffic databases"
                  onChange={(e) => {
                    setLimitations(e.target.value);
                    patch({ limitations: list(e.target.value) });
                  }}
                />
              </label>
              <label className="block text-sm font-medium text-ink">
                Pros (comma-separated)
                <textarea
                  className={input}
                  rows={2}
                  value={pros}
                  placeholder="Excellent price-to-performance ratio"
                  onChange={(e) => {
                    setPros(e.target.value);
                    patch({ pros: list(e.target.value) });
                  }}
                />
              </label>
              <label className="block text-sm font-medium text-ink">
                Cons (comma-separated)
                <textarea
                  className={input}
                  rows={2}
                  value={cons}
                  placeholder="Ticket-only support"
                  onChange={(e) => {
                    setCons(e.target.value);
                    patch({ cons: list(e.target.value) });
                  }}
                />
              </label>
            </div>
          </>
        )}

        {!product && (
          <>
            <label className="block text-sm font-medium text-ink">
              Regions served (comma-separated)
              <input
                className={input}
                value={regions}
                placeholder="US, EU, Asia"
                onChange={(e) => {
                  setRegions(e.target.value);
                  patch({ regions: list(e.target.value) });
                }}
              />
            </label>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">What to know before choosing</h3>
                  <p className="text-xs text-ink-soft">Highlight cards displayed below the provider plans.</p>
                </div>
                <button
                  type="button"
                  disabled={value.highlights.length >= 6}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent disabled:opacity-40"
                  onClick={() => patch({ highlights: [...value.highlights, { heading: "", body: "" }] })}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Add highlight
                </button>
              </div>
              <div className="space-y-3">
                {value.highlights.map((h, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <input
                      aria-label={`Highlight ${i + 1} heading`}
                      className={input}
                      maxLength={80}
                      value={h.heading}
                      placeholder="Heading"
                      onChange={(e) =>
                        patch({
                          highlights: value.highlights.map((v, n) =>
                            n === i ? { ...v, heading: e.target.value } : v,
                          ),
                        })
                      }
                    />
                    <input
                      aria-label={`Highlight ${i + 1} body`}
                      className={input}
                      maxLength={300}
                      value={h.body}
                      placeholder="One or two sentences"
                      onChange={(e) =>
                        patch({
                          highlights: value.highlights.map((v, n) =>
                            n === i ? { ...v, body: e.target.value } : v,
                          ),
                        })
                      }
                    />
                    <button
                      type="button"
                      className="mt-1.5 inline-flex items-center justify-center rounded-lg border border-line px-2.5 py-2 text-xs text-red-600 hover:border-red-300"
                      onClick={() => patch({ highlights: value.highlights.filter((_, n) => n !== i) })}
                      aria-label={`Remove highlight ${i + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Manual Pricing Card (Product Only) */}
      {product && (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-ink">Verified Pricing &amp; Terms</h2>
              <p className="text-xs text-ink-soft">
                Recorded intro and renewal prices. Leave unknown prices blank.
              </p>
            </div>
            {price && (
              <button
                type="button"
                className="text-xs font-medium text-red-600 hover:underline"
                onClick={() => patch({ manual_price: null })}
              >
                Remove price
              </button>
            )}
          </div>

          {!price ? (
            <button
              type="button"
              className="rounded-xl border border-dashed border-line bg-paper-soft/40 px-4 py-2.5 text-sm font-medium text-ink hover:border-accent"
              onClick={() =>
                patch({
                  manual_price: {
                    amount: null,
                    currency: "USD",
                    period: "month",
                    renewal: null,
                    upfront: null,
                    commitment_months: null,
                    terms: "",
                    source_url: null,
                    checked_at: null,
                  },
                })
              }
            >
              + Add verified price
            </button>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["amount", "Intro price"],
                    ["currency", "Currency"],
                    ["renewal", "Renewal price"],
                    ["upfront", "Upfront payment"],
                    ["commitment_months", "Commitment (months)"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-sm font-medium text-ink">
                    {label}
                    <input
                      className={input}
                      value={price[key] ?? ""}
                      maxLength={key === "currency" ? 3 : 30}
                      onChange={(e) =>
                        patch({
                          manual_price: {
                            ...price,
                            [key]:
                              key === "commitment_months"
                                ? e.target.value
                                  ? Number(e.target.value)
                                  : null
                                : key === "currency"
                                  ? e.target.value.toUpperCase()
                                  : e.target.value || null,
                            checked_at: null,
                          },
                        })
                      }
                    />
                  </label>
                ))}
                <div className="text-sm font-medium text-ink">
                  <p className="mb-1.5">Billing period</p>
                  <BrandSelect
                    value={price.period}
                    options={[
                      { value: "month", label: "Per month" },
                      { value: "hour", label: "Per hour" },
                    ]}
                    onChange={(period) =>
                      patch({ manual_price: { ...price, period: period as "month" | "hour", checked_at: null } })
                    }
                  />
                </div>
              </div>

              <label className="block text-sm font-medium text-ink">
                Pricing source URL
                <input
                  className={input}
                  type="url"
                  value={price.source_url ?? ""}
                  onChange={(e) =>
                    patch({ manual_price: { ...price, source_url: e.target.value || null, checked_at: null } })
                  }
                />
              </label>

              <label className="block text-sm font-medium text-ink">
                Terms, taxes &amp; renewal notes
                <textarea
                  className={input}
                  value={price.terms}
                  maxLength={4000}
                  rows={3}
                  onChange={(e) => patch({ manual_price: { ...price, terms: e.target.value, checked_at: null } })}
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper-soft/40 px-4 py-3 text-xs">
                <span className="text-ink-soft">
                  {price.checked_at
                    ? `Verified ${new Date(price.checked_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}`
                    : "Not marked verified yet"}
                </span>
                <button
                  type="button"
                  disabled={price.amount === null || !price.source_url}
                  className="rounded-lg border border-line bg-white px-3 py-1.5 font-medium text-ink hover:border-accent disabled:opacity-40"
                  onClick={() => patch({ manual_price: { ...price, checked_at: new Date().toISOString() } })}
                >
                  Mark verified now
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Always-Open Comparison Facts Card */}
      {product && (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Additional Technical &amp; Comparison Facts ({value.facts.length})
              </h2>
              <p className="text-xs text-ink-soft">
                Consistent labels such as Transfer allowance, Control panel, Root access, and Backups populate spec tables.
              </p>
            </div>
            <button
              type="button"
              disabled={value.facts.length >= 20}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent disabled:opacity-40"
              onClick={() => patch({ facts: [...value.facts, { label: "", value: "" }] })}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Add row
            </button>
          </div>

          {value.facts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-paper-soft/30 px-4 py-3 text-xs text-ink-soft">
              No additional spec rows added yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {value.facts.map((fact, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <input
                    aria-label={`Feature ${i + 1}`}
                    placeholder="Label (e.g. Transfer allowance)"
                    className={input}
                    maxLength={80}
                    value={fact.label}
                    onChange={(e) =>
                      patch({
                        facts: value.facts.map((f, n) => (n === i ? { ...f, label: e.target.value } : f)),
                      })
                    }
                  />
                  <input
                    aria-label={`Feature ${i + 1} value`}
                    placeholder="Value (e.g. 4 TB)"
                    className={input}
                    maxLength={500}
                    value={fact.value}
                    onChange={(e) =>
                      patch({
                        facts: value.facts.map((f, n) => (n === i ? { ...f, value: e.target.value } : f)),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="mt-1.5 inline-flex items-center justify-center rounded-lg border border-line px-2.5 py-2 text-xs text-red-600 hover:border-red-300"
                    onClick={() => patch({ facts: value.facts.filter((_, n) => n !== i) })}
                    aria-label={`Remove row ${i + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Always-Open FAQs Card */}
      <section className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Frequently Asked Questions ({value.faqs.length})
            </h2>
            <p className="text-xs text-ink-soft">Displayed directly on the public {product ? "plan" : "provider"} page.</p>
          </div>
          <button
            type="button"
            disabled={value.faqs.length >= 12}
            className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent disabled:opacity-40"
            onClick={() => patch({ faqs: [...value.faqs, { question: "", answer: "" }] })}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden /> Add question
          </button>
        </div>

        {value.faqs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-paper-soft/30 px-4 py-3 text-xs text-ink-soft">
            No questions added yet.
          </p>
        ) : (
          <div className="space-y-3">
            {value.faqs.map((faq, i) => (
              <div key={i} className="space-y-3 rounded-xl border border-line bg-paper-soft/25 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-soft">Question {i + 1}</span>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                    onClick={() => patch({ faqs: value.faqs.filter((_, n) => n !== i) })}
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                </div>
                <input
                  className={input}
                  placeholder="Question"
                  value={faq.question}
                  maxLength={200}
                  onChange={(e) =>
                    patch({
                      faqs: value.faqs.map((f, n) => (n === i ? { ...f, question: e.target.value } : f)),
                    })
                  }
                />
                <textarea
                  className={input}
                  placeholder="Answer"
                  rows={2}
                  maxLength={2000}
                  value={faq.answer}
                  onChange={(e) =>
                    patch({
                      faqs: value.faqs.map((f, n) => (n === i ? { ...f, answer: e.target.value } : f)),
                    })
                  }
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
