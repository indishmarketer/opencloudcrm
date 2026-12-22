"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Clock, CloudUpload, ExternalLink, X } from "lucide-react";
import SafeImage from "@/components/SafeImage";
import BrandSelect from "@/components/BrandSelect";
import DirectoryListingCheckout from "@/components/DirectoryListingCheckout";
import DirectoryStepHeader from "@/components/DirectoryStepHeader";
import DirectorySubmitBadgeCard from "@/components/DirectorySubmitBadgeCard";
import { PointerListEditor } from "@/components/DirectoryListEditors";
import { PRICING_LABELS, PRICING_OPTIONS, STATUS_LABELS } from "@/lib/directoryFields";
import type { SubmitCheckout } from "@/components/ToolSubmitForm";
import type { TokenSubmissionRecord } from "@/lib/directorySubmissions";

const GRID_BG_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)",
  backgroundSize: "44px 44px",
};

const MAX_SCREENSHOTS = 4;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ACCEPTED_MIMES = new Set(["image/png", "image/webp", "image/jpeg"]);

type StagedNewShot = { id: string; file: File; previewUrl: string; alt: string };

export default function GuestSubmissionStatusClient({
  submission: initialSubmission,
  token,
  categories,
  checkout,
  priceLabel,
  siteOrigin,
  siteName,
}: {
  submission: TokenSubmissionRecord;
  token: string;
  categories: { id: number; slug: string; name: string }[];
  checkout: SubmitCheckout | null;
  priceLabel: string;
  siteOrigin: string;
  siteName: string;
}) {
  const router = useRouter();
  const [submission, setSubmission] = useState(initialSubmission);

  // Editable state when status === "changes_requested"
  const [name, setName] = useState(initialSubmission.name);
  const [websiteUrl, setWebsiteUrl] = useState(initialSubmission.website_url);
  const [tagline, setTagline] = useState(initialSubmission.tagline || "");
  const [categoryId, setCategoryId] = useState(String(initialSubmission.category_id));
  const [subcategory, setSubcategory] = useState(initialSubmission.subcategory || "");
  const [pricingType, setPricingType] = useState(initialSubmission.pricing_type);
  const [pricingSummary, setPricingSummary] = useState(initialSubmission.pricing_summary || "");
  const [description, setDescription] = useState(initialSubmission.description || "");
  const [highlights, setHighlights] = useState<string[]>(initialSubmission.highlights || []);
  const [whoItsFor, setWhoItsFor] = useState<string[]>(initialSubmission.who_its_for || []);
  const [limitations, setLimitations] = useState<string[]>(initialSubmission.limitations || []);
  const [platforms, setPlatforms] = useState(
    initialSubmission.quick_details?.find((r) => /platform|deploy/i.test(r.label))?.value || "",
  );
  const [alternatives, setAlternatives] = useState(
    initialSubmission.quick_details?.find((r) => /alternative/i.test(r.label))?.value || "",
  );

  const [existingShots, setExistingShots] = useState<string[]>(initialSubmission.screenshots || []);
  const [alts, setAlts] = useState<Record<string, string>>(initialSubmission.screenshot_alts || {});
  const [stagedNewShots, setStagedNewShots] = useState<StagedNewShot[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const newShotsRef = useRef<StagedNewShot[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    newShotsRef.current = stagedNewShots;
  }, [stagedNewShots]);

  useEffect(() => {
    return () => {
      newShotsRef.current.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    };
  }, []);

  const totalShots = existingShots.length + stagedNewShots.length;

  function addNewShots(files: FileList | File[]) {
    setError("");
    const incoming = Array.from(files);
    const added: StagedNewShot[] = [];
    for (const file of incoming) {
      if (totalShots + added.length >= MAX_SCREENSHOTS) {
        setError(`Up to ${MAX_SCREENSHOTS} screenshots allowed.`);
        break;
      }
      if (!ACCEPTED_MIMES.has(file.type)) {
        setError(`"${file.name}" skipped — use PNG, WebP, or JPEG.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError(`"${file.name}" is over 2 MB.`);
        continue;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        alt: "",
      });
    }
    if (added.length > 0) setStagedNewShots((prev) => [...prev, ...added]);
  }

  async function handleResubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (existingShots.length + stagedNewShots.length < 1) {
      setError("Keep or upload at least 1 product screenshot.");
      return;
    }
    setSaving(true);
    try {
      const quickDetails = [
        ...(platforms.trim() ? [{ label: "Platforms / Deployment", value: platforms.trim() }] : []),
        ...(alternatives.trim() ? [{ label: "Top Alternatives", value: alternatives.trim() }] : []),
      ];
      const payload = {
        action: "resubmit",
        name: name.trim(),
        website_url: websiteUrl.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        category_id: Number(categoryId),
        subcategory: subcategory.trim(),
        pricing_type: pricingType,
        pricing_summary: pricingSummary.trim(),
        highlights: highlights.map((x) => x.trim()).filter(Boolean).slice(0, 6),
        who_its_for: whoItsFor.map((x) => x.trim()).filter(Boolean),
        limitations: limitations.map((x) => x.trim()).filter(Boolean),
        quick_details: quickDetails,
        screenshots: existingShots,
        screenshot_alts: alts,
        new_screenshot_captions: stagedNewShots.map((s) => s.alt.trim()),
      };
      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      for (const s of stagedNewShots) fd.append("new_screenshots", s.file);

      const res = await fetch(`/api/directory/submission/${encodeURIComponent(token)}`, {
        method: "PATCH",
        body: fd,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not resubmit changes.");

      stagedNewShots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setStagedNewShots([]);
      setSubmission((prev) => ({
        ...prev,
        name: name.trim(),
        tagline: tagline.trim(),
        website_url: websiteUrl.trim(),
        status: "pending",
        review_note: null,
        screenshots: Array.isArray(body.screenshots) ? body.screenshots : existingShots,
      }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resubmit changes.");
    } finally {
      setSaving(false);
    }
  }

  let domain = submission.website_url;
  try {
    domain = new URL(submission.website_url).hostname.replace(/^www\./i, "");
  } catch {
    // fallback
  }

  const pricingLabel =
    submission.pricing_summary ||
    PRICING_LABELS[submission.pricing_type] ||
    submission.pricing_type;

  const statusPill =
    submission.status === "published"
      ? { label: "Live in Directory", cls: "bg-[#dff5e8] text-[#178a4e]" }
      : submission.status === "approved_unpaid"
      ? { label: `Approved · Pay ${priceLabel} to Publish`, cls: "bg-[#f5e7c9] text-[#7b5816]" }
      : submission.status === "changes_requested"
      ? { label: "Changes Requested", cls: "bg-amber-100 text-amber-800" }
      : submission.status === "rejected"
      ? { label: "Not Accepted", cls: "bg-red-100 text-red-700" }
      : {
          label:
            submission.listing_tier === "paid"
              ? submission.paid_at
                ? "Express Review · Paid"
                : "Pending Review"
              : "Pending Review · Est. 2–3 business days",
          cls: "bg-[#f5e7c9] text-[#7b5816]",
        };

  const fieldInputClass =
    "mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-ink";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <DirectoryStepHeader currentStep={4} allCompleted backLabel="Tools Directory" backHref="/tools" />

      <div className="space-y-6">
        {/* Status Banner Card */}
        <section className="rounded-3xl border border-line bg-white px-6 py-8 text-center shadow-xs sm:px-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#dff5e8] text-[#178a4e]">
            {submission.status === "changes_requested" || submission.status === "rejected" ? (
              <AlertCircle className="h-6 w-6 text-amber-700" aria-hidden="true" />
            ) : submission.status === "pending" ? (
              <Clock className="h-6 w-6 text-[#8f6118]" aria-hidden="true" />
            ) : (
              <Check className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold text-ink">
            {submission.status === "published"
              ? `${submission.name} is Live!`
              : submission.status === "changes_requested"
              ? "Changes Requested"
              : submission.status === "approved_unpaid"
              ? "Approved — Complete Payment to Publish"
              : submission.status === "rejected"
              ? "Submission Update"
              : "Submission Status"}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            {submission.submitter_email
              ? `Updates for ${submission.name} are sent to ${submission.submitter_email}.`
              : `Tracking status for ${submission.name}.`}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className={`inline-flex rounded-full px-4 py-1 text-xs font-medium ${statusPill.cls}`}>
              {statusPill.label}
            </span>
            {submission.status === "published" && submission.rating != null && (
              <span className="inline-flex rounded-full border border-line bg-paper-soft px-3.5 py-1 text-xs font-semibold text-ink">
                ★ {Number(submission.rating).toFixed(1)} Editorial Rating
              </span>
            )}
          </div>

          {submission.review_note && (
            <div className="mx-auto mt-5 max-w-xl rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-left text-sm text-ink">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Reviewer Note
              </p>
              <p className="mt-1 whitespace-pre-line">{submission.review_note}</p>
            </div>
          )}

          {submission.status === "published" && (
            <div className="mt-5">
              <Link
                href={`/tools/${submission.category_slug}/${submission.slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90"
              >
                <span>View Live Listing</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        {/* Dark Charcoal Grid Summary Card */}
        <section className="relative overflow-hidden rounded-2xl bg-[#161616] p-5 text-white shadow-sm sm:p-6">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={GRID_BG_STYLE} />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-xl font-bold text-ink">
                {submission.logo_url ? (
                  <SafeImage
                    src={submission.logo_url}
                    alt={`${submission.name} logo`}
                    width={64}
                    height={64}
                    className="h-full w-full object-contain p-2"
                  />
                ) : (
                  <span>{submission.name.slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-xl font-bold text-white">
                  {submission.name}
                </p>
                {submission.tagline && (
                  <p className="mt-0.5 line-clamp-1 text-sm text-white/75">{submission.tagline}</p>
                )}
                <p className="mt-1 text-xs text-white/55">{domain}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/85">
                    {submission.category_name}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/85">
                    {pricingLabel}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/85">
                    {submission.screenshots.length}{" "}
                    {submission.screenshots.length === 1 ? "Screenshot" : "Screenshots"}
                  </span>
                </div>
              </div>
            </div>
            <span className="shrink-0 self-start rounded-full bg-[#f5e7c9] px-3.5 py-1.5 text-xs font-semibold text-[#7b5816] sm:self-center">
              {submission.listing_tier === "paid"
                ? `No Badge (${priceLabel})`
                : "Free with Badge ($0)"}
            </span>
          </div>
        </section>

        {/* Conditional Badge or Payment Card */}
        {submission.status !== "rejected" &&
          (submission.listing_tier === "free" ? (
            <DirectorySubmitBadgeCard
              siteOrigin={siteOrigin}
              siteName={siteName}
              categorySlug={submission.category_slug}
              slug={submission.slug}
              toolName={submission.name}
              priceLabel={priceLabel}
              submissionToken={token}
              initialBadgePageUrl={submission.badge_page_url}
              backlinkVerifiedAt={submission.backlink_verified_at}
              onSwitchedToPaid={() => {
                setSubmission((prev) => ({ ...prev, listing_tier: "paid" }));
                router.refresh();
              }}
            />
          ) : (
            <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
              <h3 className="font-display text-lg font-semibold text-ink">
                {submission.paid_at
                  ? "Express Payment Confirmed"
                  : `Complete One-Time Listing Fee (${priceLabel})`}
              </h3>
              {submission.paid_at ? (
                <p className="mt-2 text-sm text-emerald-700">
                  ✓ Payment confirmed. Status:{" "}
                  <span className="font-medium">
                    {STATUS_LABELS[submission.status] || submission.status}
                  </span>
                  .
                </p>
              ) : checkout?.method ? (
                <>
                  <p className="mt-1.5 text-sm text-ink-soft">
                    {submission.status === "approved_unpaid"
                      ? `Your listing passed review! Pay ${priceLabel} once to publish it immediately.`
                      : `Pay ${priceLabel} once to move your listing to the express 24-hour review queue.`}
                  </p>
                  <DirectoryListingCheckout
                    toolId={submission.id}
                    toolName={submission.name}
                    method={checkout.method}
                    amount={checkout.amount}
                    currency={checkout.currency}
                    quote={null}
                    razorpayKeyId={checkout.razorpayKeyId}
                    paypalClientId={checkout.paypalClientId}
                    name={checkout.name || submission.name}
                    email={submission.submitter_email || checkout.email}
                    phone={checkout.phone}
                    submissionToken={token}
                    onPaid={() => {
                      setSubmission((prev) => ({
                        ...prev,
                        paid_at: new Date().toISOString(),
                        status: prev.status === "approved_unpaid" ? "published" : prev.status,
                      }));
                      router.refresh();
                    }}
                  />
                </>
              ) : (
                <p className="mt-2 text-sm text-ink-soft">
                  Online payment is unavailable right now. Reply to our confirmation email and we will help finish checkout.
                </p>
              )}
            </section>
          ))}

        {/* Loginless Edit & Resubmit Form when reviewer requested changes */}
        {submission.status === "changes_requested" && (
          <form onSubmit={handleResubmit} className="space-y-6 rounded-2xl border border-line bg-white p-6 shadow-xs">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Update &amp; Resubmit Listing
              </h2>
              <p className="mt-1 text-xs text-ink-soft">
                Make the requested updates below and send your listing back into review. No login required.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-ink-soft" htmlFor="resub-name">
                  Tool Name
                </label>
                <input
                  id="resub-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={fieldInputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-soft" htmlFor="resub-url">
                  Website URL
                </label>
                <input
                  id="resub-url"
                  type="url"
                  required
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  className={fieldInputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-ink-soft" htmlFor="resub-tagline">
                  Tagline
                </label>
                <input
                  id="resub-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className={fieldInputClass}
                />
              </div>
              <div>
                <span className="block text-xs font-medium leading-4 text-ink-soft">Category</span>
                <div className="mt-1.5">
                  <BrandSelect
                    value={categoryId}
                    onChange={setCategoryId}
                    options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                    searchable
                    className="[&>button]:h-[42px] [&>button]:rounded-xl [&>button]:bg-white [&>button]:px-3.5"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium leading-4 text-ink-soft" htmlFor="resub-subcat">
                  Subcategory
                </label>
                <input
                  id="resub-subcat"
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="mt-1.5 h-[42px] w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-soft">Pricing Model</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRICING_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setPricingType(option.value)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                      pricingType === option.value
                        ? "border-accent bg-accent text-accent-on"
                        : "border-line bg-white text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <input
                value={pricingSummary}
                onChange={(e) => setPricingSummary(e.target.value)}
                placeholder="Pricing summary"
                className={fieldInputClass}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-ink-soft" htmlFor="resub-desc">
                Short Overview
              </label>
              <textarea
                id="resub-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={fieldInputClass}
              />
            </div>

            <PointerListEditor
              id="resub-highlights"
              label="Key Highlights (up to 6)"
              addLabel="Add highlight"
              placeholder="Add highlight..."
              items={highlights}
              onChange={setHighlights}
              tone="positive"
              maxItems={6}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <PointerListEditor
                id="resub-who"
                label="Who It's For"
                placeholder="Add item..."
                items={whoItsFor}
                onChange={setWhoItsFor}
                tone="positive"
              />
              <PointerListEditor
                id="resub-limits"
                label="Limitations"
                placeholder="Add item..."
                items={limitations}
                onChange={setLimitations}
                tone="warning"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-ink-soft" htmlFor="resub-platforms">
                  Platforms / Deployment
                </label>
                <input
                  id="resub-platforms"
                  value={platforms}
                  onChange={(e) => setPlatforms(e.target.value)}
                  className={fieldInputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-soft" htmlFor="resub-alts">
                  Top Alternatives
                </label>
                <input
                  id="resub-alts"
                  value={alternatives}
                  onChange={(e) => setAlternatives(e.target.value)}
                  className={fieldInputClass}
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-soft">
                Screenshots (1–4 images)
              </p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {existingShots.map((url, idx) => (
                  <div key={url} className="relative rounded-xl border border-line bg-paper-soft/20 p-2">
                    <button
                      type="button"
                      onClick={() => setExistingShots((prev) => prev.filter((u) => u !== url))}
                      aria-label={`Remove existing screenshot ${idx + 1}`}
                      className="absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-ink shadow-xs"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <SafeImage
                      src={url}
                      alt={alts[url] || `${name} screenshot ${idx + 1}`}
                      width={240}
                      height={140}
                      className="aspect-[16/10] w-full rounded-lg object-cover object-top"
                    />
                    <input
                      value={alts[url] || ""}
                      onChange={(e) => setAlts((prev) => ({ ...prev, [url]: e.target.value }))}
                      placeholder="Caption"
                      className="mt-2 w-full rounded-lg border border-line bg-white px-2.5 py-1 text-xs outline-none focus:border-ink"
                    />
                  </div>
                ))}
                {stagedNewShots.map((shot, idx) => (
                  <div key={shot.id} className="relative rounded-xl border border-line bg-paper-soft/20 p-2">
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(shot.previewUrl);
                        setStagedNewShots((prev) => prev.filter((s) => s.id !== shot.id));
                      }}
                      aria-label={`Remove new screenshot ${idx + 1}`}
                      className="absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-ink shadow-xs"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={shot.previewUrl}
                      alt={shot.alt || `New screenshot ${idx + 1}`}
                      className="aspect-[16/10] w-full rounded-lg object-cover object-top"
                    />
                    <input
                      value={shot.alt}
                      onChange={(e) =>
                        setStagedNewShots((prev) =>
                          prev.map((s) => (s.id === shot.id ? { ...s, alt: e.target.value } : s)),
                        )
                      }
                      placeholder="Caption"
                      className="mt-2 w-full rounded-lg border border-line bg-white px-2.5 py-1 text-xs outline-none focus:border-ink"
                    />
                  </div>
                ))}
                {totalShots < MAX_SCREENSHOTS && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex aspect-[16/10] flex-col items-center justify-center rounded-xl border-2 border-dashed border-line text-xs text-ink-soft hover:border-ink"
                  >
                    <CloudUpload className="h-5 w-5" aria-hidden="true" />
                    <span className="mt-1 font-medium">Add screenshot</span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                multiple
                onChange={(e) => {
                  if (e.target.files) addNewShots(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </div>

            {error && <p className="text-sm font-medium text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-55"
            >
              {saving ? "Uploading & Resubmitting..." : "Save & Resubmit for Review →"}
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/tools"
            className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink"
          >
            Browse Tools Directory
          </Link>
          <Link
            href="/tools/submit"
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90"
          >
            Submit Another Tool
          </Link>
        </div>
      </div>
    </div>
  );
}
