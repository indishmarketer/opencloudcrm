"use client";

import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

const LABELS = [
  { step: 1 as const, label: "1. Paste URL" },
  { step: 2 as const, label: "2. Tool Details" },
  { step: 3 as const, label: "3. Screenshots & Submit" },
];

/**
 * Persistent top navigation bar shown on all 4 screens of /tools/submit and
 * on the tokenized status route /tools/submission/[token].
 */
export default function DirectoryStepHeader({
  currentStep,
  allCompleted = false,
  backLabel,
  backHref,
  onBack,
}: {
  currentStep: 1 | 2 | 3 | 4;
  allCompleted?: boolean;
  backLabel: string;
  backHref?: string;
  onBack?: () => void;
}) {
  return (
    <div className="mb-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-ink-soft transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>
      ) : (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-ink-soft transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>
      )}

      <ol
        className="flex w-full flex-nowrap items-center justify-between gap-1 text-[10px] font-medium sm:w-auto sm:justify-start sm:gap-2 sm:text-xs"
        aria-label="Submission progress"
      >
        {LABELS.map((item) => {
          const isCompleted = allCompleted || currentStep > item.step;
          const isActive = !allCompleted && currentStep === item.step;
          const pillClass = isCompleted
            ? "bg-[#dcefe3] text-[#1f623c] border border-[#b9dfc7]"
            : isActive
            ? "bg-accent text-accent-on border border-accent"
            : "bg-accent-soft text-ink-soft border border-transparent";

          return (
            <li
              key={item.step}
              aria-current={isActive ? "step" : undefined}
              className={`inline-flex min-w-0 shrink items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-2 py-1 tracking-tight sm:gap-1 sm:px-3 sm:py-1.5 sm:tracking-normal ${pillClass}`}
            >
              <span className="truncate">{item.label}</span>
              {isCompleted && <Check className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
