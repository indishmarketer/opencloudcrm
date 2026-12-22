import crypto from "node:crypto";

const TRACKING_PARAMS = new Set([
  "ref",
  "source",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const SUBMISSION_TOKEN_TTL_DAYS = 90;

export function generateSubmissionToken(): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashSubmissionToken(rawToken);
  const expiresAt = new Date(Date.now() + SUBMISSION_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

export function hashSubmissionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function isPlausibleSubmissionToken(rawToken: unknown): rawToken is string {
  return typeof rawToken === "string" && /^[A-Za-z0-9_-]{24,128}$/.test(rawToken.trim());
}

export function normalizeListingTier(value: unknown): "free" | "paid" {
  if (value === "paid" || value === "paid_no_badge") return "paid";
  return "free";
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254 || !EMAIL_RE.test(trimmed)) return null;
  return trimmed;
}

/** Extracts lowercase domain without leading www. for duplicate checks and display. */
export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

/** Auto-prepends https:// if missing and strips common tracking query parameters. */
export function cleanSubmissionUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname.includes(".") || parsed.username || parsed.password) return null;
    for (const key of [...parsed.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.hash = "";
    const out = parsed.toString();
    return parsed.pathname === "/" && !parsed.search ? out.replace(/\/$/, "") : out;
  } catch {
    return null;
  }
}
