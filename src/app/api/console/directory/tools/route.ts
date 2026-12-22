import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool, isUniqueViolation } from "@/lib/db";
import { slugify } from "@/lib/directory";
import {
  PRICING_TYPES,
  TOOL_STATUSES,
  cleanQuickDetails,
  cleanRating,
  cleanReviewCount,
  cleanTextList,
} from "@/lib/directoryFields";
import { cleanToolUrl, emitToolReviewEvent } from "@/lib/directoryReview";
import { findToolLogo, uploadDirectoryAsset } from "@/lib/logoFetch";
import { prepareDirectoryAssets, releaseDirectoryAssets } from "@/lib/directoryAdminAssets";

export async function GET(req: NextRequest) {
  if (!(await authorizeRequest(req, "directory_admin:read")).ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const status = req.nextUrl.searchParams.get("status");
  if (status && !(TOOL_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const result = await pool.query(
    `SELECT t.id, t.slug, t.name, t.tagline, t.description, t.category_id, c.name AS category_name, c.slug AS category,
            t.subcategory, t.pricing_type, t.website_url, t.logo_url, t.screenshots, t.screenshot_alts, t.featured,
            t.status, t.source, t.created_at, t.updated_at, t.review_note, t.approved_email_sent_at,
            COALESCE(t.submitter_email, u.email) AS submitted_by_email,
            COALESCE(t.is_guest_submission, t.submitted_by_user_id IS NULL) AS is_guest_submission,
            t.badge_page_url,
            t.listing_tier, t.paid_at, t.backlink_verified_at, t.backlink_checked_at, t.backlink_error,
            t.rating::float8 AS rating, t.review_count, t.pricing_summary, t.pricing_note,
            t.highlights, t.who_its_for, t.limitations, t.quick_details, t.verified_at,
            (SELECT count(*)::int FROM directory_tool_edits e WHERE e.tool_id = t.id AND e.status = 'pending') AS pending_edits
     FROM directory_tools t
     JOIN directory_categories c ON c.id = t.category_id
     LEFT JOIN users u ON u.id = t.submitted_by_user_id
     WHERE ($1::text IS NULL OR t.status = $1)
     ORDER BY CASE WHEN t.status = 'pending' AND t.listing_tier = 'paid' THEN 0
                   WHEN t.status = 'pending' THEN 1 ELSE 2 END,
              CASE WHEN t.status = 'pending' THEN t.created_at END ASC,
              t.created_at DESC`,
    [status],
  );
  return NextResponse.json({ tools: result.rows });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeRequest(req, "directory_admin:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid tool." }, { status: 400 });
  const {
    name, tagline, description, category_id, subcategory, pricing_type, website_url, featured, status,
    rating, review_count, pricing_summary, pricing_note, highlights, who_its_for, limitations, quick_details,
    verified, auto_fetch_logo, badge_page_url, listing_tier,
  } = body;

  if (typeof name !== "string" || !name.trim() || name.length > 200) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }
  if (!Number.isInteger(category_id)) {
    return NextResponse.json({ error: "A category is required." }, { status: 400 });
  }
  const cleanUrl = cleanToolUrl(website_url);
  if (!cleanUrl) {
    return NextResponse.json({ error: "Enter a valid website or GitHub link starting with https://" }, { status: 400 });
  }
  if (!(PRICING_TYPES as readonly string[]).includes(pricing_type)) {
    return NextResponse.json({ error: "Invalid pricing type." }, { status: 400 });
  }
  if (!(await pool.query("SELECT 1 FROM directory_categories WHERE id = $1", [category_id])).rowCount) {
    return NextResponse.json({ error: "That category no longer exists." }, { status: 400 });
  }

  let assets;
  try {
    assets = auth.via === "token" ? await prepareDirectoryAssets(body) : {
      logoUrl: body.logo_url, screenshots: body.screenshots, screenshotAlts: body.screenshot_alts, uploaded: [] as string[],
    };
    if (auto_fetch_logo === true && !assets.logoUrl) {
      const fetched = await findToolLogo(cleanUrl).catch(() => null);
      if (fetched) {
        const uploadedLogo = await uploadDirectoryAsset(fetched, "directory/logos");
        assets.logoUrl = uploadedLogo;
        assets.uploaded.push(uploadedLogo);
      }
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid images." }, { status: 400 });
  }
  const cleanBadgeUrl = typeof badge_page_url === "string" && badge_page_url.trim() ? cleanToolUrl(badge_page_url) : null;
  if (typeof badge_page_url === "string" && badge_page_url.trim() && !cleanBadgeUrl) {
    await releaseDirectoryAssets(assets.uploaded);
    return NextResponse.json({ error: "Enter a valid badge page link starting with https://" }, { status: 400 });
  }
  const nextTier = listing_tier === "paid" ? "paid" : "free";
  const screenshots: string[] = Array.isArray(assets.screenshots) ? assets.screenshots : [];
  const alts = Object.fromEntries(screenshots.flatMap((url) => {
    const alt = assets.screenshotAlts?.[url];
    return typeof alt === "string" && alt.trim() ? [[url, alt.trim().slice(0, 200)]] : [];
  }));
  const slug = slugify(name.trim());
  const nextStatus = (TOOL_STATUSES as readonly string[]).includes(status) ? status : "draft";
  try {
    const result = await pool.query(
      `INSERT INTO directory_tools
        (slug, name, tagline, description, category_id, subcategory, pricing_type, website_url, logo_url, screenshots, featured, status, screenshot_alts, source,
         rating, review_count, pricing_summary, pricing_note, highlights, who_its_for, limitations, quick_details, verified_at, badge_page_url, listing_tier)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'manual',
               $14, $15, $16, $17, $18, $19, $20, $21::jsonb, CASE WHEN $22::boolean OR $12 = 'published' THEN now() ELSE NULL END, $23, $24)
       RETURNING id, slug, status, logo_url, screenshots, screenshot_alts`,
      [
        slug,
        name.trim(),
        tagline || null,
        description || null,
        category_id,
        subcategory || null,
        pricing_type,
        cleanUrl,
        assets.logoUrl || null,
        screenshots,
        !!featured,
        nextStatus,
        JSON.stringify(alts),
        cleanRating(rating),
        cleanReviewCount(review_count),
        typeof pricing_summary === "string" && pricing_summary.trim() ? pricing_summary.trim().slice(0, 140) : null,
        typeof pricing_note === "string" && pricing_note.trim() ? pricing_note.trim().slice(0, 240) : null,
        cleanTextList(highlights),
        cleanTextList(who_its_for),
        cleanTextList(limitations),
        JSON.stringify(cleanQuickDetails(quick_details)),
        verified === true,
        cleanBadgeUrl,
        nextTier,
      ]
    );
    const created = result.rows[0];
    if (created && nextStatus === "published") {
      await emitToolReviewEvent(created.id, "published").catch(() => {});
    }
    return NextResponse.json({ tool: created });
  } catch (err) {
    await releaseDirectoryAssets(assets.uploaded);
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "A tool with that name already exists." }, { status: 400 });
    }
    throw err;
  }
}
