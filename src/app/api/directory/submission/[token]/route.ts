import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { checkRateLimit, privateRateLimitKey } from "@/lib/rateLimit";
import { deleteFromR2, uploadSubmissionImageToR2 } from "@/lib/r2Upload";
import { notifyAdminOfTool, parseToolFields } from "@/lib/directoryReview";
import { findSubmissionByToken } from "@/lib/directorySubmissions";
import {
  cleanSubmissionUrl,
  hashSubmissionToken,
  isPlausibleSubmissionToken,
} from "@/lib/directorySubmissionToken";

const MAX_SCREENSHOTS = 4;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown";
  if (!(await checkRateLimit(`directory-sub-get:${privateRateLimitKey(ip)}`, 120, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { token } = await params;
  const submission = await findSubmissionByToken(token);
  if (!submission) {
    return NextResponse.json({ error: "Submission link expired or not found." }, { status: 404 });
  }
  return NextResponse.json({ submission });
}

/**
 * Loginless founder self-service actions on a tokenized submission:
 * - `save_badge_url`: store where the badge was placed on their site
 * - `switch_to_paid`: switch a free submission to the $5 No-Badge tier
 * - `resubmit`: when status = 'changes_requested', update details/screenshots & re-queue
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!isPlausibleSubmissionToken(token)) {
    return NextResponse.json({ error: "Invalid submission link." }, { status: 404 });
  }

  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const tokenHash = hashSubmissionToken(token);
  if (
    !(await checkRateLimit(`directory-sub-patch-ip:${privateRateLimitKey(ip)}`, 30, 10 * 60 * 1000)) ||
    !(await checkRateLimit(`directory-sub-patch-tok:${tokenHash}`, 20, 10 * 60 * 1000))
  ) {
    return NextResponse.json({ error: "Too many updates. Please wait a bit." }, { status: 429 });
  }

  const submission = await findSubmissionByToken(token);
  if (!submission) {
    return NextResponse.json({ error: "Submission link expired or not found." }, { status: 404 });
  }

  const contentType = req.headers.get("content-type") || "";
  const isMultipart = contentType.toLowerCase().includes("multipart/form-data");

  let body: Record<string, unknown> = {};
  let addedFiles: File[] = [];
  if (isMultipart) {
    const fd = await req.formData().catch(() => null);
    if (!fd) return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
    const rawPayload = fd.get("payload");
    if (typeof rawPayload === "string") {
      try {
        body = JSON.parse(rawPayload) as Record<string, unknown>;
      } catch {
        return NextResponse.json({ error: "Invalid submission payload." }, { status: 400 });
      }
    }
    addedFiles = fd
      .getAll("new_screenshots")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
  } else {
    body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  }

  const action = String(body.action || "resubmit");

  if (action === "save_badge_url") {
    const cleanedBadgeUrl =
      typeof body.badge_page_url === "string" ? cleanSubmissionUrl(body.badge_page_url) : null;
    if (!cleanedBadgeUrl) {
      return NextResponse.json({ error: "Enter a valid page URL starting with https://" }, { status: 400 });
    }
    await pool.query(
      "UPDATE directory_tools SET badge_page_url = $1, updated_at = now() WHERE id = $2",
      [cleanedBadgeUrl, submission.id],
    );
    return NextResponse.json({ ok: true, badge_page_url: cleanedBadgeUrl });
  }

  if (action === "switch_to_paid") {
    if (submission.paid_at) {
      return NextResponse.json({ error: "This listing is already paid." }, { status: 409 });
    }
    if (!["pending", "changes_requested"].includes(submission.status)) {
      return NextResponse.json({ error: "This listing cannot change tier right now." }, { status: 409 });
    }
    await pool.query(
      "UPDATE directory_tools SET listing_tier = 'paid', updated_at = now() WHERE id = $1 AND paid_at IS NULL",
      [submission.id],
    );
    return NextResponse.json({ ok: true, listing_tier: "paid" });
  }

  if (action !== "resubmit") {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }
  if (submission.status !== "changes_requested") {
    return NextResponse.json(
      { error: "Only submissions awaiting requested changes can be resubmitted here." },
      { status: 400 },
    );
  }

  const cleanedWebsite =
    typeof body.website_url === "string" ? cleanSubmissionUrl(body.website_url) : submission.website_url;
  const parsed = await parseToolFields({
    ...body,
    website_url: cleanedWebsite || submission.website_url,
  });
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { fields } = parsed;

  const uploadedUrls: string[] = [];
  const nextScreenshots = [...fields.screenshots];
  const nextAlts: Record<string, string> = {};

  if (body.screenshot_alts && typeof body.screenshot_alts === "object") {
    for (const [url, alt] of Object.entries(body.screenshot_alts as Record<string, unknown>)) {
      if (nextScreenshots.includes(url) && typeof alt === "string" && alt.trim()) {
        nextAlts[url] = alt.trim().slice(0, 200);
      }
    }
  }

  if (addedFiles.length > 0) {
    if (nextScreenshots.length + addedFiles.length > MAX_SCREENSHOTS) {
      return NextResponse.json({ error: `Keep at most ${MAX_SCREENSHOTS} screenshots.` }, { status: 400 });
    }
    const newCaptions = Array.isArray(body.new_screenshot_captions) ? body.new_screenshot_captions : [];
    for (let i = 0; i < addedFiles.length; i += 1) {
      const res = await uploadSubmissionImageToR2(addedFiles[i], "directory/screenshots", {
        maxBytes: MAX_UPLOAD_BYTES,
        maxWidth: 1600,
      });
      if ("error" in res) {
        await Promise.allSettled(uploadedUrls.map((u) => deleteFromR2(u)));
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      uploadedUrls.push(res.url);
      nextScreenshots.push(res.url);
      const caption = typeof newCaptions[i] === "string" ? newCaptions[i].trim().slice(0, 200) : "";
      if (caption) nextAlts[res.url] = caption;
    }
  }

  if (nextScreenshots.length === 0) {
    return NextResponse.json({ error: "Include at least 1 product screenshot." }, { status: 400 });
  }

  try {
    await pool.query(
      `UPDATE directory_tools
       SET name = $1, tagline = $2, description = $3, category_id = $4, subcategory = $5,
           pricing_type = $6, pricing_summary = $7, website_url = $8,
           screenshots = $9, screenshot_alts = $10::jsonb, highlights = $11,
           who_its_for = $12, limitations = $13, quick_details = $14::jsonb,
           status = 'pending', updated_at = now()
       WHERE id = $15 AND status = 'changes_requested'`,
      [
        fields.name,
        fields.tagline,
        fields.description,
        fields.category_id,
        fields.subcategory,
        fields.pricing_type,
        fields.pricing_summary,
        fields.website_url,
        nextScreenshots,
        JSON.stringify(nextAlts),
        fields.highlights,
        fields.who_its_for,
        fields.limitations,
        JSON.stringify(fields.quick_details),
        submission.id,
      ],
    );
  } catch (err) {
    await Promise.allSettled(uploadedUrls.map((u) => deleteFromR2(u)));
    throw err;
  }

  const dropped = (submission.screenshots || []).filter((s) => !nextScreenshots.includes(s));
  await Promise.allSettled(dropped.map((u) => deleteFromR2(u)));

  if (submission.submitter_email) {
    await notifyAdminOfTool(
      submission.submitter_email,
      "sent back requested changes on",
      fields.name,
    ).catch(() => {});
  }

  return NextResponse.json({ ok: true, status: "pending", screenshots: nextScreenshots });
}
