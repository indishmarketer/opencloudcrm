import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool } from "@/lib/db";
import {
  PRICING_TYPES,
  TOOL_STATUSES,
  cleanQuickDetails,
  cleanRating,
  cleanReviewCount,
  cleanTextList,
} from "@/lib/directoryFields";
import { cleanToolUrl, emitToolReviewEvent } from "@/lib/directoryReview";
import { prepareDirectoryAssets, releaseDirectoryAssets, deleteToolR2Assets } from "@/lib/directoryAdminAssets";

/** Keeps alt text only for screenshots the tool actually has. */
function cleanAlts(input: unknown, screenshots: string[]): string | null {
  if (!input || typeof input !== "object") return null;
  const out: Record<string, string> = {};
  for (const [url, alt] of Object.entries(input as Record<string, unknown>)) {
    if (screenshots.includes(url) && typeof alt === "string" && alt.trim()) out[url] = alt.trim().slice(0, 200);
  }
  return JSON.stringify(out);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeRequest(req, "directory_admin:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const toolId = Number(id);
  if (!Number.isInteger(toolId)) return NextResponse.json({ error: "Invalid tool." }, { status: 400 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid tool." }, { status: 400 });
  const {
    name, tagline, description, category_id, subcategory, pricing_type,
    website_url, featured, status,
    rating, review_count, pricing_summary, pricing_note,
    highlights, who_its_for, limitations, quick_details, verified, badge_page_url, listing_tier,
  } = body;

  if (pricing_type !== undefined) {
    if (!(PRICING_TYPES as readonly string[]).includes(pricing_type)) {
      return NextResponse.json({ error: "Invalid pricing type." }, { status: 400 });
    }
  }
  if (status !== undefined && !(TOOL_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  if (badge_page_url !== undefined && badge_page_url !== null && badge_page_url !== "" && !cleanToolUrl(badge_page_url)) {
    return NextResponse.json({ error: "Enter a valid badge page link starting with https://" }, { status: 400 });
  }
  if (listing_tier !== undefined && listing_tier !== "free" && listing_tier !== "paid") {
    return NextResponse.json({ error: "Invalid listing tier." }, { status: 400 });
  }

  if (name !== undefined && (typeof name !== "string" || !name.trim() || name.length > 200)) {
    return NextResponse.json({ error: "Enter a tool name of up to 200 characters." }, { status: 400 });
  }
  for (const [value, max] of [[tagline, 300], [description, 10_000], [subcategory, 100]] as const) {
    if (value != null && (typeof value !== "string" || value.length > max)) {
      return NextResponse.json({ error: "A listing field is invalid or too long." }, { status: 400 });
    }
  }
  if (category_id !== undefined && (!Number.isInteger(category_id)
    || !(await pool.query("SELECT 1 FROM directory_categories WHERE id = $1", [category_id])).rowCount)) {
    return NextResponse.json({ error: "That category no longer exists." }, { status: 400 });
  }

  const before = await pool.query("SELECT logo_url, screenshots, screenshot_alts, status, source, updated_at::text AS version FROM directory_tools WHERE id = $1", [toolId]);
  const previous = before.rows[0];
  if (!previous) return NextResponse.json({ error: "Tool not found." }, { status: 404 });
  if (auth.via === "token" && previous.source !== "manual" && previous.status !== "published" && status === "published") {
    return NextResponse.json({ error: "Use the directory review action to approve and publish a submission." }, { status: 400 });
  }

  let assets;
  try {
    assets = auth.via === "token" ? await prepareDirectoryAssets(body) : {
      logoUrl: body.logo_url, screenshots: body.screenshots, screenshotAlts: body.screenshot_alts, uploaded: [],
    };
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid images." }, { status: 400 });
  }
  const { logoUrl, screenshots, screenshotAlts, uploaded } = assets;
  const nextAlts = cleanAlts(
    screenshotAlts ?? (Array.isArray(screenshots) ? previous.screenshot_alts : undefined),
    Array.isArray(screenshots) ? screenshots : previous.screenshots || [],
  );
  const nextRating = rating === undefined ? undefined : cleanRating(rating);
  const nextReviewCount = review_count === undefined ? undefined : cleanReviewCount(review_count);
  const nextPricingSummary = pricing_summary === undefined
    ? undefined
    : typeof pricing_summary === "string" && pricing_summary.trim() ? pricing_summary.trim().slice(0, 140) : null;
  const nextPricingNote = pricing_note === undefined
    ? undefined
    : typeof pricing_note === "string" && pricing_note.trim() ? pricing_note.trim().slice(0, 240) : null;
  const nextHighlights = highlights === undefined ? undefined : cleanTextList(highlights);
  const nextWhoItsFor = who_its_for === undefined ? undefined : cleanTextList(who_its_for);
  const nextLimitations = limitations === undefined ? undefined : cleanTextList(limitations);
  const nextQuickDetails = quick_details === undefined ? undefined : JSON.stringify(cleanQuickDetails(quick_details));

  const result = await pool.query(
    `UPDATE directory_tools SET
      name = COALESCE($1, name),
      tagline = COALESCE($2, tagline),
      description = COALESCE($3, description),
      category_id = COALESCE($4, category_id),
      subcategory = COALESCE($5, subcategory),
      pricing_type = COALESCE($6, pricing_type),
      website_url = COALESCE($7, website_url),
      logo_url = COALESCE($8, logo_url),
      screenshots = COALESCE($9, screenshots),
      featured = COALESCE($10, featured),
      status = COALESCE($11, status),
      screenshot_alts = COALESCE($13, screenshot_alts),
      rating = CASE WHEN $15::boolean THEN $16::numeric(3,2) ELSE rating END,
      review_count = COALESCE($17, review_count),
      pricing_summary = CASE WHEN $18::boolean THEN $19 ELSE pricing_summary END,
      pricing_note = CASE WHEN $20::boolean THEN $21 ELSE pricing_note END,
      highlights = COALESCE($22, highlights),
      who_its_for = COALESCE($23, who_its_for),
      limitations = COALESCE($24, limitations),
      quick_details = COALESCE($25::jsonb, quick_details),
      verified_at = CASE WHEN $26::boolean THEN now() WHEN $11 = 'published' AND verified_at IS NULL THEN now() ELSE verified_at END,
      badge_page_url = CASE WHEN $27::boolean THEN $28 ELSE badge_page_url END,
      listing_tier = COALESCE($29, listing_tier),
      updated_at = now()
     WHERE id = $12 AND updated_at = $14::timestamptz
     RETURNING id, slug, status, logo_url, screenshots, screenshot_alts`,
    [
      typeof name === "string" ? name.trim() : null,
      tagline ?? null,
      description ?? null,
      Number.isInteger(category_id) ? category_id : null,
      subcategory ?? null,
      pricing_type ?? null,
      website_url !== undefined ? cleanToolUrl(website_url) : null,
      logoUrl ?? null,
      Array.isArray(screenshots) ? screenshots : null,
      typeof featured === "boolean" ? featured : null,
      status ?? null,
      toolId,
      nextAlts,
      previous.version,
      rating !== undefined,
      nextRating ?? null,
      nextReviewCount ?? null,
      pricing_summary !== undefined,
      nextPricingSummary ?? null,
      pricing_note !== undefined,
      nextPricingNote ?? null,
      nextHighlights ?? null,
      nextWhoItsFor ?? null,
      nextLimitations ?? null,
      nextQuickDetails ?? null,
      verified === true,
      badge_page_url !== undefined,
      badge_page_url ? cleanToolUrl(badge_page_url) : null,
      listing_tier === "free" || listing_tier === "paid" ? listing_tier : null,
    ]
  ).catch(async (error) => {
    await releaseDirectoryAssets(uploaded);
    throw error;
  });
  if (!result.rowCount) {
    await releaseDirectoryAssets(uploaded);
    return NextResponse.json({ error: "Tool changed during the edit. Reload and try again." }, { status: 409 });
  }

  // Clean up whatever R2 assets this edit just dropped -- an old logo
  // that got replaced, or screenshots removed from the array -- so
  // nothing orphans in storage once the DB no longer references it.
  if (previous) {
    const droppedAssets: string[] = [];
    if (logoUrl !== undefined && previous.logo_url && previous.logo_url !== logoUrl) {
      droppedAssets.push(previous.logo_url);
    }
    if (Array.isArray(screenshots)) {
      for (const s of previous.screenshots || []) {
        if (!screenshots.includes(s)) droppedAssets.push(s);
      }
    }
    await releaseDirectoryAssets(droppedAssets);
  }

  // Publishing from the edit form starts the same review workflow as Approve.
  if (status === "published" && previous && previous.status !== "published") {
    await emitToolReviewEvent(toolId, "published").catch(() => {});
  }

  return NextResponse.json({ ok: true, tool: result.rows[0] });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeRequest(req, "directory_admin:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.via === "token" && req.nextUrl.searchParams.get("confirm") !== "true") {
    return NextResponse.json({ error: "Explicitly confirm deletion." }, { status: 400 });
  }

  const { id } = await params;
  const toolId = Number(id);
  if (!Number.isInteger(toolId)) return NextResponse.json({ error: "Invalid tool." }, { status: 400 });

  const existing = await pool.query<{ logo_url: string | null; screenshots: string[] }>(
    "SELECT logo_url, screenshots FROM directory_tools WHERE id = $1",
    [toolId],
  );
  const target = existing.rows[0];
  if (!target) return NextResponse.json({ error: "Tool not found." }, { status: 404 });

  try {
    await deleteToolR2Assets([target.logo_url, ...(target.screenshots || [])], true);
  } catch (err) {
    console.error("Failed to delete tool assets from R2:", err);
    return NextResponse.json(
      { error: "Could not delete uploaded images from Cloudflare R2. Please try again." },
      { status: 502 },
    );
  }

  await pool.query("DELETE FROM directory_tools WHERE id = $1", [toolId]);
  return NextResponse.json({ ok: true });
}
