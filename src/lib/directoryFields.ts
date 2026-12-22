// Shared by server routes and client forms, so no server imports here.

export const PRICING_TYPES = ["free", "freemium", "paid", "free_api", "paid_api"] as const;

export const PRICING_OPTIONS = [
  { value: "free", label: "Free" },
  { value: "freemium", label: "Freemium" },
  { value: "paid", label: "Paid" },
  { value: "free_api", label: "Free API" },
  { value: "paid_api", label: "Paid API" },
];

export const PRICING_LABELS: Record<string, string> = {
  free: "Free",
  freemium: "Freemium",
  paid: "Paid",
  free_api: "Free API",
  paid_api: "Paid API",
};

export const HERO_PRICING_OPTIONS = [
  { value: "", label: "Match pricing type" },
  { value: "Free", label: "Free" },
  { value: "Freemium", label: "Freemium" },
  { value: "Paid", label: "Paid" },
  { value: "Free tier · Open-source", label: "Free tier · Open-source" },
  { value: "Open-source · Self-hosted", label: "Open-source · Self-hosted" },
  { value: "Free trial available", label: "Free trial available" },
  { value: "Free API", label: "Free API" },
  { value: "Paid API", label: "Paid API" },
  { value: "Custom / Enterprise", label: "Custom / Enterprise" },
];

export type QuickDetailRow = { label: string; value: string };

/** Normalizes a list of short bullet strings (highlights, who_its_for, limitations). */
export function cleanTextList(input: unknown, maxItems = 12, maxLen = 200): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (trimmed) out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

/** Normalizes key-value rows for the Quick Details & Pricing table. */
export function cleanQuickDetails(input: unknown, maxRows = 12): QuickDetailRow[] {
  if (!Array.isArray(input)) return [];
  const out: QuickDetailRow[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const label = typeof row.label === "string" ? row.label.trim().slice(0, 80) : "";
    const value = typeof row.value === "string" ? row.value.trim().slice(0, 300) : "";
    if (label && value) out.push({ label, value });
    if (out.length >= maxRows) break;
  }
  return out;
}

/** Validates an optional 0-5 star rating (rounded to 1 decimal place). */
export function cleanRating(input: unknown): number | null {
  if (input === null || input === undefined || input === "") return null;
  const n = typeof input === "number" ? input : Number(input);
  if (!Number.isFinite(n) || n < 0 || n > 5) return null;
  return Math.round(n * 10) / 10;
}

/** Validates a non-negative integer review count. */
export function cleanReviewCount(input: unknown): number {
  if (input === null || input === undefined || input === "") return 0;
  const n = typeof input === "number" ? input : Number(input);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1_000_000, Math.floor(n));
}

export const TOOL_STATUSES = ["draft", "pending", "changes_requested", "approved_unpaid", "published", "rejected"] as const;

export const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  pending: "Waiting for review",
  changes_requested: "Changes requested",
  approved_unpaid: "Approved, payment due",
  published: "Live",
  rejected: "Not accepted",
};

/** Fields a submitter can propose in an edit request, with labels for
 * showing the change to an admin. */
export const EDITABLE_FIELDS: Record<string, string> = {
  name: "Name",
  tagline: "Tagline",
  description: "Overview",
  website_url: "Link",
  category_id: "Category",
  pricing_type: "Pricing",
  pricing_summary: "Pricing label",
  highlights: "What you can do",
  who_its_for: "Who it's for",
  limitations: "Limitations",
  quick_details: "Quick details",
  screenshots: "Screenshots",
};

/** A listing link must be a plain http(s) URL: it's rendered as a link on
 * a public page, so anything else (javascript:, data:) is refused. */
export function cleanToolUrl(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Alt text for a listing screenshot: the stored one, or a descriptive
 * fallback from the tool name. */
export function screenshotAlt(toolName: string, url: string, alts: Record<string, string> | null | undefined, index: number) {
  const stored = alts?.[url];
  return stored && stored.trim() ? stored : `${toolName} screenshot ${index + 1}`;
}

/** Search snippet from a long description: the first paragraph, cut at a
 * word boundary near 155 characters. Skips heading and list lines. */
export function metaFromDescription(description: string | null | undefined, max = 155): string {
  const first = (description || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith("## ") && !p.startsWith("- "));
  if (!first) return "";
  const flat = first.replace(/\s+/g, " ");
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}...`;
}

export type DescriptionBlock =
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] }
  | { type: "paragraph"; text: string };

/** Splits a plain-text description into blocks: "## " lines are headings,
 * "- " lines are bullet lists, everything else is a paragraph. */
export function parseDescription(description: string | null | undefined): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  for (const chunk of (description || "").replace(/\r\n/g, "\n").split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    let para: string[] = [];
    const flush = () => {
      if (para.length) blocks.push({ type: "paragraph", text: para.join(" ") });
      para = [];
    };
    for (const line of lines) {
      if (line.startsWith("## ")) {
        flush();
        blocks.push({ type: "heading", text: line.slice(3).trim() });
      } else if (line.startsWith("- ")) {
        flush();
        const last = blocks[blocks.length - 1];
        if (last?.type === "list") last.items.push(line.slice(2).trim());
        else blocks.push({ type: "list", items: [line.slice(2).trim()] });
      } else {
        para.push(line);
      }
    }
    flush();
  }
  return blocks;
}

/** Extracts narrative blocks plus checkmark highlights for "About & What You Can Do".
 * When explicit highlights exist on the listing, uses those directly; otherwise
 * falls back to bullet items inside description so existing listings get the
 * 2-column checklist automatically. */
export function splitAboutAndHighlights(
  description: string | null | undefined,
  explicitHighlights: string[] | null | undefined,
): { prose: DescriptionBlock[]; highlights: string[] } {
  const blocks = parseDescription(description);
  const custom = cleanTextList(explicitHighlights);
  if (custom.length > 0) {
    return { prose: blocks, highlights: custom };
  }
  const derived: string[] = [];
  const prose: DescriptionBlock[] = [];
  for (const block of blocks) {
    if (block.type === "list" && derived.length === 0) {
      derived.push(...block.items.slice(0, 12));
    } else {
      prose.push(block);
    }
  }
  return { prose, highlights: derived };
}

/** Builds the always-present "Who It's For" and "Limitations" two-column
 * lists, preferring admin/submitter-supplied points and falling back to
 * truthful category/pricing guidance on older listings that have not been
 * enriched yet so the section never disappears from a tool page. */
export function buildWhoItsForAndLimitations(tool: {
  name: string;
  category_name?: string | null;
  subcategory?: string | null;
  pricing_type: string;
  who_its_for?: string[] | null;
  limitations?: string[] | null;
}): { whoItsFor: string[]; limitations: string[] } {
  const customFor = cleanTextList(tool.who_its_for);
  const customLimits = cleanTextList(tool.limitations);
  const cat = (tool.category_name || "software").toLowerCase();

  const whoItsFor = customFor.length > 0 ? customFor : [
    `Teams & creators looking for ${cat}`,
    tool.subcategory ? `Workflows focused on ${tool.subcategory.toLowerCase()}` : `Marketers and builders comparing ${cat} options`,
    tool.pricing_type === "free" || tool.pricing_type === "free_api"
      ? "Users seeking a free option without upfront cost"
      : tool.pricing_type === "freemium"
        ? "Users who want to test a free tier before upgrading"
        : "Teams ready to invest in dedicated tooling",
  ];

  const limitations = customLimits.length > 0 ? customLimits : [
    "Review current plan quotas on the official website",
    tool.pricing_type === "paid" || tool.pricing_type === "paid_api"
      ? "Requires a paid plan for ongoing usage"
      : "Advanced features or higher limits may require paid tiers",
    "Check integration compatibility with your existing stack",
  ];

  return { whoItsFor, limitations };
}

/** Parses legacy multi-section markdown descriptions (with ## What you can do,
 * ## Who it's for, ## Pricing, ## Alternatives headings) into cleanly separated
 * fields so "About & What You Can Do" stays a short intro + checkmark pointers
 * without repeating Who It's For / Pricing / Alternatives inside the same card. */
export function parseStructuredToolContent(tool: {
  name: string;
  tagline?: string | null;
  description?: string | null;
  category_name?: string | null;
  subcategory?: string | null;
  pricing_type: string;
  pricing_summary?: string | null;
  website_url?: string;
  highlights?: string[] | null;
  who_its_for?: string[] | null;
  limitations?: string[] | null;
  quick_details?: QuickDetailRow[] | null;
}): {
  aboutSummary: string;
  highlights: string[];
  whoItsFor: string[];
  limitations: string[];
  pricingDetail: string | null;
  alternativesDetail: string | null;
} {
  const blocks = parseDescription(tool.description);
  const introParagraphs: string[] = [];
  const extractedBullets: string[] = [];
  const whoParagraphs: string[] = [];
  const whoBullets: string[] = [];
  const limitBullets: string[] = [];
  const pricingParagraphs: string[] = [];
  const altParagraphs: string[] = [];

  let section: "intro" | "what" | "who" | "limits" | "pricing" | "alternatives" | "other" = "intro";

  for (const block of blocks) {
    if (block.type === "heading") {
      const h = block.text.toLowerCase();
      if (/what you can do|features|capabilities|highlights/.test(h)) section = "what";
      else if (/who it.?s for|best for|ideal for/.test(h)) section = "who";
      else if (/limitation|cons|drawback|caveat/.test(h)) section = "limits";
      else if (/pricing|cost|plan/.test(h)) section = "pricing";
      else if (/alternative|competitor|similar/.test(h)) section = "alternatives";
      else section = "other";
      continue;
    }

    if (block.type === "list") {
      if (section === "who") whoBullets.push(...block.items);
      else if (section === "limits") limitBullets.push(...block.items);
      else if (section === "intro" || section === "what" || section === "other") extractedBullets.push(...block.items);
      continue;
    }

    if (section === "intro") introParagraphs.push(block.text);
    else if (section === "who") whoParagraphs.push(block.text);
    else if (section === "pricing") pricingParagraphs.push(block.text);
    else if (section === "alternatives") altParagraphs.push(block.text);
  }

  const rawAbout = introParagraphs.join(" ").trim() || (tool.tagline || "").trim();
  const aboutSummary = rawAbout.length > 360 ? `${rawAbout.slice(0, 357).replace(/\s+\S*$/, "")}...` : rawAbout;

  const customHighlights = cleanTextList(tool.highlights);
  const highlights = customHighlights.length > 0 ? customHighlights : cleanTextList(extractedBullets, 8);

  // Convert a "## Who it's for" prose paragraph into clean bullet points if needed.
  const derivedWhoFromProse = whoParagraphs
    .join(" ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/[.!?]+$/, "").trim())
    .filter((s) => s.length >= 12);
  const fallbackWhoLimits = buildWhoItsForAndLimitations({
    ...tool,
    who_its_for: cleanTextList(tool.who_its_for).length > 0
      ? tool.who_its_for
      : whoBullets.length > 0
        ? whoBullets
        : derivedWhoFromProse,
    limitations: cleanTextList(tool.limitations).length > 0
      ? tool.limitations
      : limitBullets,
  });

  const pricingDetail = pricingParagraphs[0] || null;
  const alternativesDetail = altParagraphs[0] || null;

  return {
    aboutSummary,
    highlights,
    whoItsFor: fallbackWhoLimits.whoItsFor,
    limitations: fallbackWhoLimits.limitations,
    pricingDetail,
    alternativesDetail,
  };
}
