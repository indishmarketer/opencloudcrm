"use client";

import { useState } from "react";
import { AlertTriangle, Check, Plus, X } from "lucide-react";
import { PRICING_OPTIONS, type QuickDetailRow } from "@/lib/directoryFields";

export function computePricingSummary(pricingType: string, openSource: boolean): string {
  const base = PRICING_OPTIONS.find((o) => o.value === pricingType)?.label || "Free";
  if (!openSource) return "";
  if (pricingType === "free") return "Open-source · Self-hosted";
  if (pricingType === "freemium") return "Free tier · Open-source";
  return `${base} · Open-source`;
}

export function isOpenSourceSummary(summary: string | null | undefined): boolean {
  return typeof summary === "string" && /open-source|self-hosted/i.test(summary);
}

/**
 * Interactive bullet-list editor used in /tools/submit and /account/tools/[id].
 * Avoids raw multiline textareas while syncing immediately to a clean string[].
 */
export function PointerListEditor({
  id,
  label,
  hint,
  placeholder,
  items,
  onChange,
  tone = "positive",
  maxItems = 10,
}: {
  id?: string;
  label: string;
  hint?: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
  tone?: "positive" | "warning";
  maxItems?: number;
}) {
  const [draftItem, setDraftItem] = useState("");

  function commitDraft() {
    const cleaned = draftItem.trim();
    if (!cleaned || items.length >= maxItems) return;
    onChange([...items, cleaned]);
    setDraftItem("");
  }

  function updateItem(index: number, value: string) {
    onChange(items.map((item, idx) => (idx === index ? value : item)));
  }

  function removeEmptyOnBlur(index: number) {
    const val = items[index]?.trim() ?? "";
    if (!val) {
      onChange(items.filter((_, idx) => idx !== index));
    } else if (val !== items[index]) {
      updateItem(index, val);
    }
  }

  const icon =
    tone === "warning" ? (
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
    ) : (
      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
    );

  return (
    <div className="space-y-2.5">
      <div>
        <label className="text-sm font-medium text-ink" htmlFor={id}>
          {label}
        </label>
        {hint && <p className="mt-0.5 text-xs text-ink-soft">{hint}</p>}
      </div>

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-center gap-2 rounded-xl border border-line bg-paper-soft/40 px-3 py-1.5"
            >
              {icon}
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(idx, e.target.value)}
                onBlur={() => removeEmptyOnBlur(idx)}
                className="min-w-0 flex-1 bg-transparent py-1 text-sm text-ink outline-none"
              />
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                aria-label={`Remove item ${idx + 1}`}
                className="rounded-md p-1 text-ink-soft transition-colors hover:bg-paper hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {items.length < maxItems && (
        <div className="flex items-center gap-2">
          <input
            id={id}
            type="text"
            value={draftItem}
            placeholder={placeholder}
            onChange={(e) => setDraftItem(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitDraft();
              }
            }}
            className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 py-2 text-sm outline-none transition-colors focus:border-ink"
          />
          <button
            type="button"
            onClick={commitDraft}
            disabled={!draftItem.trim()}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
      )}
    </div>
  );
}

export function QuickDetailsEditor({
  rows,
  onChange,
  maxRows = 12,
}: {
  rows: QuickDetailRow[];
  onChange: (next: QuickDetailRow[]) => void;
  maxRows?: number;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Quick Details
          </p>
          <p className="mt-0.5 text-xs text-ink-soft">
            Optional facts like Deployment, Integrations, or Alternatives.
          </p>
        </div>
        {rows.length < maxRows && (
          <button
            type="button"
            onClick={() => onChange([...rows, { label: "", value: "" }])}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add row
          </button>
        )}
      </div>
      {rows.length > 0 && (
        <div className="space-y-2">
          {rows.map((row, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <input
                placeholder="Label (e.g. Integrations)"
                value={row.label}
                onChange={(e) =>
                  onChange(rows.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                }
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-ink sm:w-44"
              />
              <input
                placeholder="Value (e.g. Slack, Zapier, REST API)"
                value={row.value}
                onChange={(e) =>
                  onChange(rows.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))
                }
                className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-ink"
              />
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, i) => i !== idx))}
                aria-label={`Remove row ${idx + 1}`}
                className="rounded-md p-1.5 text-ink-soft transition-colors hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
