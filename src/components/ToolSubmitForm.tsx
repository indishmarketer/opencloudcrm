"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CloudUpload, Globe, Pencil, X } from "lucide-react";
import SafeImage from "@/components/SafeImage";
import BrandSelect from "@/components/BrandSelect";
import Turnstile from "@/components/Turnstile";
import UpdatesOptIn from "@/components/UpdatesOptIn";
import DirectoryListingCheckout from "@/components/DirectoryListingCheckout";
import DirectoryStepHeader from "@/components/DirectoryStepHeader";
import DirectorySubmitBadgeCard from "@/components/DirectorySubmitBadgeCard";
import { PointerListEditor } from "@/components/DirectoryListEditors";
import { PRICING_LABELS, PRICING_OPTIONS } from "@/lib/directoryFields";
import { trackEvent } from "@/lib/gtag";

const MAX_SCREENSHOTS = 4;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ACCEPTED_MIMES = new Set(["image/png", "image/webp", "image/jpeg"]);
const DRAFT_KEY = "directory-submit-draft-v2";

type Category = { id: number; slug: string; name: string };

export type SubmitCheckout = {
  method: "razorpay" | "paypal" | null;
  amount: number;
  currency: "INR" | "USD";
  razorpayKeyId: string | null;
  paypalClientId: string | null;
  name: string;
  email: string;
  phone: string | null;
};

type StagedScreenshot = {
  id: string;
  file: File;
  previewUrl: string;
  alt: string;
};

type Draft = {
  website_url: string;
  looked_up: string;
  domain: string;
  auto_fetched: boolean;
  logo_url: string;
  logo_preview: string;
  name: string;
  tagline: string;
  category_id: string;
  subcategory: string;
  pricing_type: string;
  pricing_summary: string;
  description: string;
  highlights: string[];
  who_its_for: string[];
  limitations: string[];
  platforms: string;
  alternatives: string;
  listing_tier: "free" | "paid";
  submitter_email: string;
};

type SubmittedResult = {
  submission_token: string;
  status_url: string;
  tool: {
    id: number;
    slug: string;
    category_slug: string;
    category_name: string;
    name: string;
    tagline: string | null;
    website_url: string;
    domain: string;
    logo_url: string | null;
    screenshots: string[];
    pricing_type: string;
    pricing_summary: string | null;
    listing_tier: "free" | "paid";
    submitter_email: string;
    status: string;
  };
};

const EMPTY_DRAFT = (defaultEmail: string): Draft => ({
  website_url: "",
  looked_up: "",
  domain: "",
  auto_fetched: false,
  logo_url: "",
  logo_preview: "",
  name: "",
  tagline: "",
  category_id: "",
  subcategory: "",
  pricing_type: "free",
  pricing_summary: "",
  description: "",
  highlights: [],
  who_its_for: [],
  limitations: [],
  platforms: "",
  alternatives: "",
  listing_tier: "free",
  submitter_email: defaultEmail,
});

const GRID_BG_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)",
  backgroundSize: "44px 44px",
};

function domainFromRaw(raw: string): string {
  try {
    const candidate = /^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`;
    return new URL(candidate).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

export default function ToolSubmitForm({
  categories,
  subcategories,
  checkout,
  priceLabel,
  siteOrigin,
  siteName,
  defaultEmail = "",
}: {
  categories: Category[];
  subcategories: string[];
  checkout: SubmitCheckout | null;
  priceLabel: string;
  siteOrigin: string;
  siteName: string;
  defaultEmail?: string;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<Draft>(() => EMPTY_DRAFT(defaultEmail));
  const [restored, setRestored] = useState(false);

  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [editingBasicInfo, setEditingBasicInfo] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [customLogoFile, setCustomLogoFile] = useState<File | null>(null);
  const [customLogoPreview, setCustomLogoPreview] = useState<string>("");

  const [stagedScreenshots, setStagedScreenshots] = useState<StagedScreenshot[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [stageError, setStageError] = useState("");

  const [turnstileToken, setTurnstileToken] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [updatesOptIn, setUpdatesOptIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState<SubmittedResult | null>(null);
  const [paidNow, setPaidNow] = useState(false);

  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const customLogoInputRef = useRef<HTMLInputElement>(null);
  const stagedRef = useRef<StagedScreenshot[]>([]);
  const customLogoRef = useRef<string>("");

  useEffect(() => {
    stagedRef.current = stagedScreenshots;
  }, [stagedScreenshots]);

  useEffect(() => {
    customLogoRef.current = customLogoPreview;
  }, [customLogoPreview]);

  // Revoke any remaining browser blob URLs cleanly when leaving the flow.
  useEffect(() => {
    return () => {
      stagedRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      if (customLogoRef.current) URL.revokeObjectURL(customLogoRef.current);
    };
  }, []);

  const handleTurnstile = useCallback((token: string) => setTurnstileToken(token), []);

  // Restore saved text draft once after mount so client reloads keep Step 2 copy.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Draft>;
        if (parsed.website_url && parsed.looked_up) {
          setDraft({
            ...EMPTY_DRAFT(defaultEmail),
            ...parsed,
            submitter_email: parsed.submitter_email || defaultEmail,
          });
          setStep(2);
        }
      }
    } catch {
      // Ignore storage read errors
    }
    setRestored(true);
  }, [defaultEmail]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!restored) return;
    try {
      if (draft.looked_up) {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      }
    } catch {
      // Ignore private mode quota failures
    }
  }, [draft, restored]);

  function setField<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function clearAllStagedMedia() {
    setStagedScreenshots((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      return [];
    });
    if (customLogoPreview) {
      URL.revokeObjectURL(customLogoPreview);
      setCustomLogoPreview("");
    }
    setCustomLogoFile(null);
  }

  function clearDraft() {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore
    }
  }

  function resetWholeFlow() {
    clearDraft();
    clearAllStagedMedia();
    setDraft(EMPTY_DRAFT(defaultEmail));
    setLookupError("");
    setStageError("");
    setSubmitError("");
    setSubmitted(null);
    setPaidNow(false);
    setEditingBasicInfo(false);
    setLogoFailed(false);
    setStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleFetchUrl(event: React.FormEvent) {
    event.preventDefault();
    const typed = draft.website_url.trim();
    if (!typed) return;

    setLooking(true);
    setLookupError("");
    setLogoFailed(false);

    const sameUrl = typed === draft.looked_up;
    try {
      const res = await fetch("/api/directory/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: typed }),
      });
      const body = await res.json().catch(() => ({}));

      if (res.status === 409) {
        setLookupError(body.error || "This domain is already in our directory.");
        setLooking(false);
        return;
      }
      if (res.status === 400 || res.status === 429) {
        setLookupError(body.error || "Enter a valid public website URL.");
        setLooking(false);
        return;
      }

      if (res.ok) {
        const finalUrl = body.url || typed;
        const autoHighlights = Array.isArray(body.highlights) ? (body.highlights as string[]).slice(0, 6) : [];
        setDraft((prev) => ({
          ...prev,
          website_url: finalUrl,
          looked_up: typed,
          domain: body.domain || domainFromRaw(finalUrl),
          auto_fetched: Boolean(body.name || body.logo || body.logo_preview || body.tagline),
          logo_url: sameUrl ? prev.logo_url || body.logo || "" : body.logo || "",
          logo_preview: sameUrl ? prev.logo_preview || body.logo_preview || "" : body.logo_preview || "",
          name: sameUrl ? prev.name || body.name || "" : body.name || "",
          tagline: sameUrl ? prev.tagline || body.tagline || "" : body.tagline || "",
          description: sameUrl ? prev.description || body.description || "" : body.description || "",
          pricing_type: sameUrl
            ? prev.pricing_type || body.pricing_type || "free"
            : body.pricing_type || "free",
          highlights: sameUrl && prev.highlights.length > 0 ? prev.highlights : autoHighlights,
          ...(sameUrl
            ? {}
            : {
                who_its_for: [],
                limitations: [],
                platforms: "",
                alternatives: "",
                pricing_summary: "",
                subcategory: "",
                category_id: "",
              }),
        }));
        if (!sameUrl) setEditingBasicInfo(!body.name);
        setStep(2);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        // Website blocked scraper or timed out; allow manual entry on Step 2
        const cleanFallback = body.url || typed;
        setDraft((prev) => ({
          ...prev,
          website_url: cleanFallback,
          looked_up: typed,
          domain: body.domain || domainFromRaw(cleanFallback),
          logo_preview: sameUrl ? prev.logo_preview || body.logo_preview || "" : body.logo_preview || "",
          auto_fetched: Boolean(body.logo_preview),
        }));
        setEditingBasicInfo(true);
        setStep(2);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      setLookupError("We could not check that website right now. Try again in a moment.");
    } finally {
      setLooking(false);
    }
  }

  function addScreenshotFiles(files: FileList | File[]) {
    setStageError("");
    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    const currentCount = stagedScreenshots.length;
    if (currentCount >= MAX_SCREENSHOTS) {
      setStageError(`You can stage up to ${MAX_SCREENSHOTS} screenshots.`);
      return;
    }

    const accepted: StagedScreenshot[] = [];
    for (const file of incoming) {
      if (currentCount + accepted.length >= MAX_SCREENSHOTS) {
        setStageError(`Only the first ${MAX_SCREENSHOTS} screenshots were added.`);
        break;
      }
      if (!ACCEPTED_MIMES.has(file.type)) {
        setStageError(`"${file.name}" skipped. Use PNG, WebP, or JPEG.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setStageError(`"${file.name}" is over 2 MB. Please compress or resize it.`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        alt: "",
      });
    }

    if (accepted.length > 0) {
      setStagedScreenshots((prev) => [...prev, ...accepted]);
    }
  }

  function removeScreenshot(id: string) {
    setStagedScreenshots((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  }

  function handleCustomLogoPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ACCEPTED_MIMES.has(file.type) || file.size > MAX_FILE_BYTES) {
      setLookupError("Logo must be PNG, WebP, or JPEG under 2 MB.");
      return;
    }
    if (customLogoPreview) URL.revokeObjectURL(customLogoPreview);
    setCustomLogoFile(file);
    setCustomLogoPreview(URL.createObjectURL(file));
    setLogoFailed(false);
    if (customLogoInputRef.current) customLogoInputRef.current.value = "";
  }

  async function handleFinalSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError("");

    if (!draft.name.trim()) {
      setSubmitError("Enter your tool's name on Step 2.");
      return;
    }
    if (!draft.category_id) {
      setSubmitError("Select a category on Step 2.");
      return;
    }
    if (stagedScreenshots.length < 1 || stagedScreenshots.length > MAX_SCREENSHOTS) {
      setSubmitError("Stage at least 1 product screenshot (up to 4) before submitting.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(draft.submitter_email.trim())) {
      setSubmitError("Enter a valid contact email address.");
      return;
    }
    if (!turnstileToken) {
      setSubmitError("Complete the verification check before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const quickDetails = [
        ...(draft.platforms.trim()
          ? [{ label: "Platforms / Deployment", value: draft.platforms.trim() }]
          : []),
        ...(draft.alternatives.trim()
          ? [{ label: "Top Alternatives", value: draft.alternatives.trim() }]
          : []),
      ];

      const payload = {
        website_url: draft.website_url,
        name: draft.name.trim(),
        tagline: draft.tagline.trim(),
        description: draft.description.trim(),
        category_id: Number(draft.category_id),
        subcategory: draft.subcategory.trim(),
        pricing_type: draft.pricing_type,
        pricing_summary: draft.pricing_summary.trim(),
        highlights: draft.highlights.map((x) => x.trim()).filter(Boolean).slice(0, 6),
        who_its_for: draft.who_its_for.map((x) => x.trim()).filter(Boolean),
        limitations: draft.limitations.map((x) => x.trim()).filter(Boolean),
        quick_details: quickDetails,
        logo_url: customLogoFile ? "" : draft.logo_url,
        screenshot_alts_list: stagedScreenshots.map((s) => s.alt.trim()),
        listing_tier: draft.listing_tier,
        submitter_email: draft.submitter_email.trim().toLowerCase(),
        turnstileToken,
        hp: honeypot,
        updates_opt_in: updatesOptIn,
      };

      const formData = new FormData();
      formData.append("payload", JSON.stringify(payload));
      for (const item of stagedScreenshots) {
        formData.append("screenshots", item.file);
      }
      if (customLogoFile) {
        formData.append("logo_file", customLogoFile);
      }

      const res = await fetch("/api/directory/submit", {
        method: "POST",
        body: formData,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Could not submit your listing. Please try again.");
      }

      trackEvent("tool_submitted", {
        category_id: draft.category_id,
        pricing_type: draft.pricing_type,
        listing_tier: draft.listing_tier,
        has_screenshot: true,
      });

      clearDraft();
      clearAllStagedMedia();
      setSubmitted(body as SubmittedResult);
      setStep(4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not submit your listing.");
    } finally {
      setSubmitting(false);
    }
  }

  const categoryOptions = categories.map((c) => ({ value: String(c.id), label: c.name }));
  const fieldInputClass =
    "mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink placeholder:text-ink-soft/60";
  const displayDomain = draft.domain || domainFromRaw(draft.website_url);
  const logoSrc = customLogoPreview || draft.logo_preview || (!logoFailed ? draft.logo_url : "");
  const step2Ready = Boolean(draft.name.trim() && draft.category_id);

  // ============================================================================
  // SCREEN 1: PASTE URL
  // ============================================================================
  if (step === 1) {
    return (
      <div>
        <DirectoryStepHeader currentStep={1} backLabel="Tools Directory" backHref="/tools" />

        {/* Neutral Dark Charcoal Grid Hero */}
        <section className="relative overflow-hidden rounded-3xl bg-[#161616] px-6 py-12 text-center text-white shadow-sm sm:px-10 sm:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={GRID_BG_STYLE} />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/60">
              TOOL SUBMISSION
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Get your tool listed
            </h1>
            <p className="mt-3 text-sm text-white/75 sm:text-base">
              Paste your website link and we auto-fill your name, tagline, and logo.
            </p>

            <form
              onSubmit={handleFetchUrl}
              className="mx-auto mt-7 flex max-w-xl flex-col gap-2 rounded-2xl bg-white p-1.5 shadow-lg sm:flex-row sm:items-center sm:pl-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1.5 sm:px-0 sm:py-0">
                <Globe className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                <label htmlFor="submit-tool-url" className="sr-only">
                  Your tool website URL
                </label>
                <input
                  id="submit-tool-url"
                  type="text"
                  inputMode="url"
                  required
                  autoFocus
                  placeholder="yourtool.com"
                  value={draft.website_url}
                  onChange={(e) => {
                    setField("website_url", e.target.value);
                    if (lookupError) setLookupError("");
                  }}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/65 sm:text-base"
                />
              </div>
              <button
                type="submit"
                disabled={looking || !draft.website_url.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-55"
              >
                {looking ? "Fetching details..." : "Fetch Details →"}
              </button>
            </form>

            {lookupError && (
              <p role="alert" className="mt-3 text-sm font-medium text-amber-300">
                {lookupError}
              </p>
            )}

            <p className="mt-4 text-xs text-white/55">
              Takes about 2 minutes · No account needed to start
            </p>
          </div>
        </section>

        {/* How It Works */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">How It Works</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[
              {
                num: "1",
                title: "Paste your URL",
                body: "We fetch your logo, name, and tagline automatically.",
              },
              {
                num: "2",
                title: "Add tool details",
                body: "Enter features, pricing, and honest limitations.",
              },
              {
                num: "3",
                title: "Screenshots & submit",
                body: "Stage images, pick Free or $5, and submit.",
              },
            ].map((item) => (
              <div
                key={item.num}
                className="rounded-2xl border border-line bg-white p-5 shadow-xs"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-on">
                  {item.num}
                </span>
                <p className="mt-3.5 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-1.5 text-xs leading-5 text-ink-soft">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Listing Options (Comparison only: no buttons, links, or radios) */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">Listing Options</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Compare options below. You pick one on Step 3 before submitting.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white p-6 shadow-xs">
              <p className="text-sm font-semibold text-ink">Free with Badge</p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">$0</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
                {[
                  "Listed permanently",
                  "Add our small badge on your site",
                  "Reviewed in 2–3 business days",
                ].map((line) => (
                  <li key={line} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative rounded-2xl border-2 border-accent/70 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">No Badge Required</p>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                  Recommended
                </span>
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-ink">{priceLabel} once</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
                {[
                  "Listed permanently",
                  "No badge or backlink needed",
                  "Express review within 24 hours",
                ].map((line) => (
                  <li key={line} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Questions People Ask First (Detailed 2x3 grid) */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">
            Questions People Ask First
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {[
              {
                q: "Is it really free?",
                a: `Yes, listing is completely free forever when you place our small dark or light badge on your website footer. If you prefer not to add a backlink, you can choose the one-time ${priceLabel} option with zero badge requirements.`,
              },
              {
                q: "Who sets the star rating?",
                a: "Our editorial team hand-tests every submitted product before assigning an independent star rating. Paying for express review only speeds up your queue time; it never buys a higher rating or search ranking.",
              },
              {
                q: "When do screenshots upload?",
                a: "Staged screenshots stay strictly inside your browser while you preview and add captions. Images are only validated and uploaded to our servers when you click Submit on Step 3, keeping drafts clean.",
              },
              {
                q: "Can I update my listing later?",
                a: "Yes. After submitting, you receive a private management link by email with zero login required. You can update pricing, copy, badge URLs, or screenshots whenever your product evolves.",
              },
              {
                q: "What could get a submission rejected?",
                a: `We decline affiliate bridge pages, white-label clones, waitlist-only landing pages with no working product, and unauthorized third-party submissions. Paid ${priceLabel} express listings that cannot be listed are refunded in full.`,
              },
              {
                q: "How long does the review take?",
                a: `Free with Badge listings are checked by hand within 2–3 business days once your badge link is live. Express ${priceLabel} submissions jump to the front of the review queue and are typically published within 24 hours.`,
              },
            ].map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-line bg-white p-5 shadow-xs"
              >
                <p className="text-sm font-semibold text-ink">{item.q}</p>
                <p className="mt-2 text-xs leading-5 text-ink-soft">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 2: TOOL DETAILS
  // ============================================================================
  if (step === 2) {
    return (
      <div>
        <DirectoryStepHeader
          currentStep={2}
          backLabel="Back to URL"
          onBack={() => {
            setStep(1);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />

        <div className="space-y-6">
          {/* Compact Dark Charcoal Grid Preview Card */}
          <div className="relative overflow-hidden rounded-2xl bg-[#161616] p-5 text-white shadow-sm sm:p-6">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={GRID_BG_STYLE} />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-xl font-bold text-ink shadow-xs">
                  {logoSrc ? (
                    <SafeImage
                      src={logoSrc}
                      alt={`${draft.name || "Tool"} logo`}
                      width={64}
                      height={64}
                      unoptimized
                      onError={() => setLogoFailed(true)}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <span>
                      {(draft.name || displayDomain || "T").trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold text-white">
                    {draft.name || "Your tool name"}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-sm text-white/75">
                    {draft.tagline || "Add a crisp one-line description of your tool"}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="text-white/60">{displayDomain}</span>
                    {draft.auto_fetched && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1e3a29] px-2.5 py-0.5 text-[11px] font-medium text-[#7fe1a4]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" aria-hidden="true" />
                        Auto-fetched from URL
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingBasicInfo((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/10 sm:self-center"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                {editingBasicInfo ? "Done editing" : "Edit basic info"}
              </button>
            </div>

            {editingBasicInfo && (
              <div className="relative mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-white/75" htmlFor="edit-basic-name">
                    Tool Name
                  </label>
                  <input
                    id="edit-basic-name"
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) => setField("name", e.target.value)}
                    placeholder="e.g. Stripe"
                    className="mt-1 w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:border-white/40"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-white/75" htmlFor="edit-basic-tagline">
                    One-line Tagline
                  </label>
                  <input
                    id="edit-basic-tagline"
                    type="text"
                    value={draft.tagline}
                    onChange={(e) => setField("tagline", e.target.value)}
                    placeholder="Accept payments online, worldwide"
                    className="mt-1 w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:border-white/40"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <label className="text-xs font-medium text-white/75" htmlFor="edit-basic-logo">
                      Logo URL (optional)
                    </label>
                    <input
                      id="edit-basic-logo"
                      type="url"
                      value={draft.logo_url}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          logo_url: nextVal,
                          logo_preview: "",
                        }));
                        setLogoFailed(false);
                      }}
                      placeholder="https://yourtool.com/logo.png"
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs text-white outline-none placeholder:text-white/40 focus:border-white/40"
                    />
                  </div>
                  <div className="pt-4">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20">
                      <span>{customLogoFile ? "Change custom logo" : "Upload logo file"}</span>
                      <input
                        ref={customLogoInputRef}
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        onChange={handleCustomLogoPick}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Card 1: Classification & Pricing */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">
              Classification &amp; Pricing
            </h2>

            <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-medium leading-4 text-ink-soft">Category</span>
                <div className="mt-1.5">
                  <BrandSelect
                    value={draft.category_id}
                    onChange={(val) => setField("category_id", val)}
                    options={categoryOptions}
                    placeholder="Choose category"
                    searchable
                    searchPlaceholder="Search categories..."
                    className="[&>button]:h-[42px] [&>button]:rounded-xl [&>button]:bg-white [&>button]:px-3.5"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium leading-4 text-ink-soft" htmlFor="tool-subcategory">
                  Subcategory
                </label>
                <input
                  id="tool-subcategory"
                  type="text"
                  list="directory-subcategory-suggestions"
                  value={draft.subcategory}
                  onChange={(e) => setField("subcategory", e.target.value)}
                  placeholder="e.g. Payment Processing"
                  className="mt-1.5 h-[42px] w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink outline-none transition-colors focus:border-ink placeholder:text-ink-soft/60"
                />
                {subcategories.length > 0 && (
                  <datalist id="directory-subcategory-suggestions">
                    {subcategories.map((sub) => (
                      <option key={sub} value={sub} />
                    ))}
                  </datalist>
                )}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-ink-soft">Pricing Model</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRICING_OPTIONS.map((option) => {
                  const active = draft.pricing_type === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setField("pricing_type", option.value)}
                      aria-pressed={active}
                      className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-accent bg-accent text-accent-on"
                          : "border-line bg-white text-ink hover:border-ink/40"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <label className="text-xs font-medium text-ink-soft" htmlFor="pricing-summary">
                Pricing Summary (displays on listing card)
              </label>
              <input
                id="pricing-summary"
                type="text"
                value={draft.pricing_summary}
                onChange={(e) => setField("pricing_summary", e.target.value)}
                placeholder="Pay-as-you-go · 2.9% + 30¢ per transaction"
                className={fieldInputClass}
              />
            </div>
          </section>

          {/* Card 2: About & What You Can Do */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">
              About &amp; What You Can Do
            </h2>
            <div className="mt-4">
              <label className="text-xs font-medium text-ink-soft" htmlFor="tool-description">
                Short Overview (describe what the tool does in 2–3 plain sentences)
              </label>
              <textarea
                id="tool-description"
                rows={3}
                value={draft.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Describe who uses your tool, what problem it solves, and its main workflow."
                className={fieldInputClass}
              />
            </div>
            <div className="mt-5">
              <PointerListEditor
                id="tool-highlights"
                label="Key Highlights (up to 6)"
                addLabel="Add highlight"
                placeholder="e.g. Global credit card & bank payouts"
                items={draft.highlights}
                onChange={(items) => setField("highlights", items)}
                tone="positive"
                maxItems={6}
              />
            </div>
          </section>

          {/* Card 3: Who It's For & Limitations */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">
              Who It&apos;s For &amp; Limitations
            </h2>
            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              <PointerListEditor
                id="tool-who-its-for"
                label="Who It's For"
                addLabel="Add item"
                placeholder="e.g. SaaS & subscription apps"
                items={draft.who_its_for}
                onChange={(items) => setField("who_its_for", items)}
                tone="positive"
                maxItems={8}
              />
              <PointerListEditor
                id="tool-limitations"
                label="Limitations"
                addLabel="Add item"
                placeholder="e.g. Fees add up at high volume"
                items={draft.limitations}
                onChange={(items) => setField("limitations", items)}
                tone="warning"
                maxItems={8}
              />
            </div>
            <p className="mt-4 text-xs italic text-ink-soft">
              * Honest caveats speed up review.
            </p>
          </section>

          {/* Card 4: Quick Details */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">Quick Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-ink-soft" htmlFor="tool-platforms">
                  Platforms / Deployment
                </label>
                <input
                  id="tool-platforms"
                  type="text"
                  value={draft.platforms}
                  onChange={(e) => setField("platforms", e.target.value)}
                  placeholder="Web, API, iOS, Android"
                  className={fieldInputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-soft" htmlFor="tool-alternatives">
                  Top Alternatives
                </label>
                <input
                  id="tool-alternatives"
                  type="text"
                  value={draft.alternatives}
                  onChange={(e) => setField("alternatives", e.target.value)}
                  placeholder="Paddle, Lemon Squeezy, Razorpay"
                  className={fieldInputClass}
                />
              </div>
            </div>
          </section>

          {/* Bottom Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-ink-soft">
              Saved locally in browser · Ratings are added by our team
            </p>
            <button
              type="button"
              disabled={!step2Ready}
              onClick={() => {
                setStep(3);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              Continue to Screenshots →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 3: SCREENSHOTS & SUBMIT
  // ============================================================================
  if (step === 3) {
    return (
      <form onSubmit={handleFinalSubmit} noValidate>
        <DirectoryStepHeader
          currentStep={3}
          backLabel="Back to Details"
          onBack={() => {
            setStep(2);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />

        <div className="space-y-6">
          {/* Card 1: Product Screenshots (1-4 images staged client-side only) */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">
              Product Screenshots (1–4 images)
            </h2>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                addScreenshotFiles(e.dataTransfer.files);
              }}
              onClick={() => screenshotInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  screenshotInputRef.current?.click();
                }
              }}
              className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragOver
                  ? "border-accent bg-accent-soft/40"
                  : "border-line bg-paper-soft/25 hover:border-ink/40"
              }`}
            >
              <CloudUpload className="h-9 w-9 text-ink-soft/75" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-ink">
                Drag &amp; drop screenshots or click to browse
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                PNG, WebP, or JPEG · Max 2 MB each
              </p>
              <input
                ref={screenshotInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                multiple
                onChange={(e) => {
                  if (e.target.files) addScreenshotFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </div>

            <div className="mt-4 flex justify-center">
              <span className="rounded-full bg-[#f4ede2] px-4 py-1.5 text-center text-xs font-medium text-[#625647]">
                Staged in your browser. Images only upload when you click Submit.
              </span>
            </div>

            {stageError && (
              <p role="alert" className="mt-3 text-center text-xs font-medium text-red-600">
                {stageError}
              </p>
            )}

            {stagedScreenshots.length > 0 && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {stagedScreenshots.map((shot, idx) => (
                  <div
                    key={shot.id}
                    className="relative rounded-2xl border border-line bg-paper-soft/25 p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => removeScreenshot(shot.id)}
                      aria-label={`Remove screenshot ${idx + 1}`}
                      className="absolute right-4 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-ink shadow-xs transition-colors hover:bg-ink hover:text-paper"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={shot.previewUrl}
                        alt={shot.alt || `Staged screenshot ${idx + 1}`}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <input
                      type="text"
                      value={shot.alt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStagedScreenshots((prev) =>
                          prev.map((s) => (s.id === shot.id ? { ...s, alt: val } : s)),
                        );
                      }}
                      placeholder={`Caption (e.g. Dashboard view)`}
                      className="mt-2.5 w-full rounded-xl border border-line bg-white px-3 py-1.5 text-xs text-ink outline-none focus:border-ink placeholder:text-ink-soft/60"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Card 2: Choose Listing Option */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">Choose Listing Option</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {[
                {
                  value: "free" as const,
                  title: "Free with Badge",
                  price: "$0",
                  recommended: false,
                  bullets: [
                    "Listed permanently",
                    "Add our small badge after submit",
                    "Reviewed in 2–3 business days",
                  ],
                },
                {
                  value: "paid" as const,
                  title: "No Badge Required",
                  price: `${priceLabel} once`,
                  recommended: true,
                  bullets: [
                    "Listed permanently",
                    "No badge or backlink needed",
                    "Express review within 24 hours",
                  ],
                },
              ].map((tier) => {
                const active = draft.listing_tier === tier.value;
                return (
                  <button
                    key={tier.value}
                    type="button"
                    onClick={() => setField("listing_tier", tier.value)}
                    aria-pressed={active}
                    className={`flex flex-col rounded-2xl border p-5 text-left transition-all ${
                      active
                        ? "border-2 border-accent bg-[#fdfaf5] shadow-xs"
                        : "border-line bg-white hover:border-ink/35"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5 text-sm font-semibold text-ink">
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                            active ? "border-accent" : "border-ink-soft/50"
                          }`}
                        >
                          {active && <span className="h-2 w-2 rounded-full bg-accent" />}
                        </span>
                        {tier.title}
                      </span>
                      {tier.recommended && (
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                          Recommended
                        </span>
                      )}
                    </div>
                    <p className="mt-2 font-display text-3xl font-bold text-ink">{tier.price}</p>
                    <ul className="mt-4 space-y-2 text-sm text-ink-soft">
                      {tier.bullets.map((line) => (
                        <li key={line} className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: Your Contact & Review Summary */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-semibold text-ink">
              Your Contact &amp; Review Summary
            </h2>

            <div className="mt-4 max-w-md">
              <label className="text-xs font-medium text-ink-soft" htmlFor="submitter-email">
                Contact Email (for review updates)
              </label>
              <input
                id="submitter-email"
                type="email"
                required
                value={draft.submitter_email}
                onChange={(e) => setField("submitter_email", e.target.value)}
                placeholder="founder@yourtool.com"
                className={fieldInputClass}
              />
            </div>

            {/* Honeypot spam trap */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="hp-company-website">Leave blank</label>
              <input
                id="hp-company-website"
                name="hp"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="mt-5 rounded-2xl border border-line bg-[#faf7f1] p-4">
              <p className="text-sm font-semibold text-ink">Ready to Submit</p>
              <ul className="mt-2.5 space-y-1.5 text-sm text-ink-soft">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>{draft.name || "Tool"} details completed</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-4 w-4 shrink-0 ${
                      stagedScreenshots.length > 0 ? "text-emerald-600" : "text-amber-600"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {stagedScreenshots.length}{" "}
                    {stagedScreenshots.length === 1 ? "screenshot" : "screenshots"} staged locally
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>
                    Selected:{" "}
                    {draft.listing_tier === "paid"
                      ? `No Badge Required (${priceLabel} once)`
                      : "Free with Badge ($0)"}
                  </span>
                </li>
              </ul>
            </div>

            <p className="mt-4 text-xs italic text-ink-soft">
              Star ratings are assigned by our team after hand-testing.
            </p>

            <div className="mt-4">
              <UpdatesOptIn checked={updatesOptIn} onChange={setUpdatesOptIn} />
            </div>

            <div className="mt-4">
              <Turnstile onToken={handleTurnstile} />
            </div>

            {submitError && (
              <p role="alert" className="mt-3 text-sm font-medium text-red-600">
                {submitError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="text-sm font-medium text-ink-soft transition-colors hover:text-ink"
              >
                ← Edit Details
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90 disabled:opacity-55"
              >
                {submitting ? "Uploading & Submitting..." : "Submit Listing for Review →"}
              </button>
            </div>
          </section>
        </div>
      </form>
    );
  }

  // ============================================================================
  // SCREEN 4: CONFIRMATION (All 3 pills green with checkmarks)
  // ============================================================================
  const resultTool = submitted?.tool;
  const pricingLabel =
    resultTool?.pricing_summary ||
    (resultTool?.pricing_type ? PRICING_LABELS[resultTool.pricing_type] || resultTool.pricing_type : "");

  return (
    <div>
      <DirectoryStepHeader currentStep={4} allCompleted backLabel="Tools Directory" backHref="/tools" />

      {resultTool && submitted && (
        <div className="space-y-6">
          {/* Confirmation Hero Card */}
          <section className="rounded-3xl border border-line bg-white px-6 py-9 text-center shadow-xs sm:px-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#dff5e8] text-[#178a4e]">
              <Check className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-ink">Submission Received!</h1>
            <p className="mt-2 text-sm text-ink-soft">
              <span className="font-medium text-ink">{resultTool.name}</span> is now queued for
              review. We will email updates to{" "}
              <span className="font-medium text-ink">{resultTool.submitter_email}</span>.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="inline-flex rounded-full bg-[#f5e7c9] px-4 py-1 text-xs font-medium text-[#7b5816]">
                {resultTool.listing_tier === "paid"
                  ? paidNow
                    ? "Payment Confirmed · 24h Express Review"
                    : "Pending Express Review / Payment"
                  : "Pending Review · Est. 2–3 business days"}
              </span>
              <Link
                href={submitted.status_url}
                className="inline-flex rounded-full border border-line px-4 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                Open private status link →
              </Link>
            </div>
          </section>

          {/* Dark Charcoal Grid Summary Card */}
          <section className="relative overflow-hidden rounded-2xl bg-[#161616] p-5 text-white shadow-sm sm:p-6">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={GRID_BG_STYLE} />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-xl font-bold text-ink">
                  {resultTool.logo_url ? (
                    <SafeImage
                      src={resultTool.logo_url}
                      alt={`${resultTool.name} logo`}
                      width={64}
                      height={64}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <span>{resultTool.name.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold text-white">
                    {resultTool.name}
                  </p>
                  {resultTool.tagline && (
                    <p className="mt-0.5 line-clamp-1 text-sm text-white/75">
                      {resultTool.tagline}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-white/55">{resultTool.domain}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/85">
                      {resultTool.category_name}
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/85">
                      {pricingLabel}
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/85">
                      {resultTool.screenshots.length}{" "}
                      {resultTool.screenshots.length === 1 ? "Screenshot" : "Screenshots"}
                    </span>
                  </div>
                </div>
              </div>

              <span className="shrink-0 self-start rounded-full bg-[#f5e7c9] px-3.5 py-1.5 text-xs font-semibold text-[#7b5816] sm:self-center">
                {resultTool.listing_tier === "paid"
                  ? `No Badge (${priceLabel})`
                  : "Free with Badge ($0)"}
              </span>
            </div>
          </section>

          {/* Conditional Next Step Card */}
          {resultTool.listing_tier === "free" ? (
            <DirectorySubmitBadgeCard
              siteOrigin={siteOrigin}
              siteName={siteName}
              categorySlug={resultTool.category_slug}
              slug={resultTool.slug}
              toolName={resultTool.name}
              priceLabel={priceLabel}
              submissionToken={submitted.submission_token}
              onSwitchedToPaid={() =>
                setSubmitted((prev) =>
                  prev ? { ...prev, tool: { ...prev.tool, listing_tier: "paid" } } : prev,
                )
              }
            />
          ) : (
            <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
              <h3 className="font-display text-lg font-semibold text-ink">
                {paidNow ? "Express Payment Confirmed" : `Next Step: Express Listing Fee (${priceLabel})`}
              </h3>
              {paidNow ? (
                <p className="mt-2 text-sm text-emerald-700">
                  ✓ Payment received! Your listing is prioritized in our 24-hour express review queue.
                </p>
              ) : (
                <>
                  <p className="mt-1.5 text-sm text-ink-soft">
                    Pay the one-time {priceLabel} fee now to jump straight into our 24-hour express
                    queue, or wait until our team approves your tool and use the checkout link we
                    send to <span className="font-medium text-ink">{resultTool.submitter_email}</span>.
                  </p>
                  {checkout?.method ? (
                    <DirectoryListingCheckout
                      toolId={resultTool.id}
                      toolName={resultTool.name}
                      method={checkout.method}
                      amount={checkout.amount}
                      currency={checkout.currency}
                      quote={null}
                      razorpayKeyId={checkout.razorpayKeyId}
                      paypalClientId={checkout.paypalClientId}
                      name={checkout.name || resultTool.name}
                      email={resultTool.submitter_email}
                      phone={checkout.phone}
                      submissionToken={submitted.submission_token}
                      onPaid={() => setPaidNow(true)}
                    />
                  ) : (
                    <p className="mt-3 text-xs text-ink-soft">
                      Online payment will open from your approval email once reviewed.
                    </p>
                  )}
                </>
              )}
            </section>
          )}

          {/* What Happens Next */}
          <section className="rounded-2xl border border-line bg-white p-6 shadow-xs">
            <h3 className="font-display text-lg font-semibold text-ink">What Happens Next</h3>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {[
                {
                  title: "1. Review",
                  body: "We verify tool details & screenshots.",
                },
                {
                  title: "2. Hand-test & rate",
                  body: "Our team assigns the star rating.",
                },
                {
                  title: "3. Go live",
                  body: "Published & confirmation email sent.",
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl border border-line bg-paper-soft/40 p-4"
                >
                  <p className="text-sm font-semibold text-ink">{card.title}</p>
                  <p className="mt-1 text-xs text-ink-soft">{card.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Bottom Centered Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/tools"
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink"
            >
              Browse Tools Directory
            </Link>
            <button
              type="button"
              onClick={resetWholeFlow}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-on transition-opacity hover:opacity-90"
            >
              Submit Another Tool
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
