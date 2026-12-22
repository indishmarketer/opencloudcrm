import { pool } from "@/lib/db";
import { slugify } from "@/lib/directory";
import { deleteFromR2 } from "@/lib/r2Upload";
import {
  extractDomain,
  hashSubmissionToken,
  isPlausibleSubmissionToken,
} from "@/lib/directorySubmissionToken";
import type { ToolFields } from "@/lib/directoryReview";

export type DuplicateToolMatch = {
  id: number;
  name: string;
  slug: string;
  category_slug: string;
  status: string;
  listing_tier: "free" | "paid";
  paid_at: Date | null;
  submitted_by_user_id: number | null;
  submitter_email: string | null;
};

/**
 * Finds an active/non-rejected directory listing matching either the
 * normalized hostname (with www. stripped) or tool slug.
 */
export async function findDuplicateListing(
  websiteUrl: string,
  name?: string | null,
): Promise<DuplicateToolMatch | null> {
  const domain = extractDomain(websiteUrl);
  const slug = name ? slugify(name.trim()) : "";
  if (!domain && !slug) return null;

  const result = await pool.query<DuplicateToolMatch>(
    `SELECT t.id, t.name, t.slug, c.slug AS category_slug, t.status, t.listing_tier, t.paid_at,
            t.submitted_by_user_id, t.submitter_email
     FROM directory_tools t
     JOIN directory_categories c ON c.id = t.category_id
     WHERE t.status <> 'rejected'
       AND (
         ($1 <> '' AND regexp_replace(lower(split_part(split_part(t.website_url, '://', 2), '/', 1)), '^www\\.', '') = $1)
         OR ($2 <> '' AND t.slug = $2)
       )
     ORDER BY CASE WHEN t.status = 'published' THEN 0 ELSE 1 END, t.created_at DESC
     LIMIT 1`,
    [domain, slug],
  );
  return result.rows[0] ?? null;
}

export type PersistSubmissionInput = {
  slug: string;
  fields: ToolFields;
  logoUrl: string | null;
  screenshotAlts: Record<string, string>;
  listingTier: "free" | "paid";
  submitterEmail: string;
  submitterName: string | null;
  userId: number | null;
  tokenHash: string;
  tokenExpiresAt: Date;
  uploadedUrls: string[];
  queryRunner?: Pick<typeof pool, "query">;
  cleanupAsset?: (url: string) => Promise<void>;
};

/**
 * Inserts a new submitted listing into Postgres, rolling back all uploaded R2
 * objects if the insert fails for any reason so zero orphan files remain.
 */
export async function persistSubmissionWithRollback(input: PersistSubmissionInput): Promise<{
  id: number;
  slug: string;
  status: string;
}> {
  const db = input.queryRunner ?? pool;
  try {
    const inserted = await db.query<{ id: number; slug: string; status: string }>(
      `INSERT INTO directory_tools
        (slug, name, tagline, description, category_id, subcategory, pricing_type, pricing_summary,
         website_url, logo_url, screenshots, screenshot_alts, highlights, who_its_for, limitations,
         quick_details, status, source, submitted_by_user_id, submitter_email, submitter_name,
         is_guest_submission, listing_tier, submission_token_hash, submission_token_expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
               $9, $10, $11, $12::jsonb, $13, $14, $15,
               $16::jsonb, 'pending', 'user', $17, $18, $19,
               $20, $21, $22, $23)
       RETURNING id, slug, status`,
      [
        input.slug,
        input.fields.name,
        input.fields.tagline,
        input.fields.description,
        input.fields.category_id,
        input.fields.subcategory,
        input.fields.pricing_type,
        input.fields.pricing_summary,
        input.fields.website_url,
        input.logoUrl,
        input.fields.screenshots,
        JSON.stringify(input.screenshotAlts),
        input.fields.highlights,
        input.fields.who_its_for,
        input.fields.limitations,
        JSON.stringify(input.fields.quick_details),
        input.userId,
        input.submitterEmail,
        input.submitterName,
        input.userId === null,
        input.listingTier,
        input.tokenHash,
        input.tokenExpiresAt,
      ],
    );
    return inserted.rows[0];
  } catch (error) {
    const clean = input.cleanupAsset ?? deleteFromR2;
    await Promise.allSettled(input.uploadedUrls.map((url) => clean(url)));
    throw error;
  }
}

export type TokenSubmissionRecord = {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category_id: number;
  category_slug: string;
  category_name: string;
  subcategory: string | null;
  pricing_type: string;
  pricing_summary: string | null;
  website_url: string;
  logo_url: string | null;
  screenshots: string[];
  screenshot_alts: Record<string, string>;
  highlights: string[];
  who_its_for: string[];
  limitations: string[];
  quick_details: { label: string; value: string }[];
  rating: number | null;
  status: string;
  review_note: string | null;
  listing_tier: "free" | "paid";
  paid_at: string | null;
  badge_page_url: string | null;
  backlink_verified_at: string | null;
  backlink_checked_at: string | null;
  backlink_error: string | null;
  submitter_email: string | null;
  submitter_name: string | null;
  submitted_by_user_id: number | null;
  created_at: string;
};

export async function findSubmissionByToken(rawToken: string): Promise<TokenSubmissionRecord | null> {
  if (!isPlausibleSubmissionToken(rawToken)) return null;
  const hash = hashSubmissionToken(rawToken);
  const result = await pool.query<TokenSubmissionRecord>(
    `SELECT t.id, t.slug, t.name, t.tagline, t.description, t.category_id, c.slug AS category_slug,
            c.name AS category_name, t.subcategory, t.pricing_type, t.pricing_summary,
            t.website_url, t.logo_url, t.screenshots, t.screenshot_alts,
            t.highlights, t.who_its_for, t.limitations, t.quick_details,
            CASE WHEN t.status = 'published' THEN t.rating::float8 ELSE NULL END AS rating,
            t.status, t.review_note, t.listing_tier, t.paid_at, t.badge_page_url,
            t.backlink_verified_at, t.backlink_checked_at, t.backlink_error,
            COALESCE(t.submitter_email, u.email) AS submitter_email,
            COALESCE(t.submitter_name, u.name) AS submitter_name,
            t.submitted_by_user_id, t.created_at
     FROM directory_tools t
     JOIN directory_categories c ON c.id = t.category_id
     LEFT JOIN users u ON u.id = t.submitted_by_user_id
     WHERE t.submission_token_hash = $1
       AND (t.submission_token_expires_at IS NULL OR t.submission_token_expires_at > now())
     LIMIT 1`,
    [hash],
  );
  return result.rows[0] ?? null;
}
