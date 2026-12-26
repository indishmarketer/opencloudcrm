import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { pool, isUniqueViolation } from "@/lib/db";
import { checkRateLimit, privateRateLimitKey } from "@/lib/rateLimit";
import { verifyTurnstile } from "@/lib/turnstile";
import { slugify } from "@/lib/directory";
import { findToolLogo, uploadDirectoryAsset } from "@/lib/logoFetch";
import { deleteFromR2, rehostImageFromUrl, uploadSubmissionImageToR2 } from "@/lib/r2Upload";
import { SITE_URL } from "@/lib/siteMeta";
import { emitWebhookEvent } from "@/lib/webhookEvents";
import { parseToolFields, notifyAdminOfTool } from "@/lib/directoryReview";
import { raiseInboxAlert } from "@/lib/systemAlerts";
import { sendDirectoryEmail } from "@/lib/directoryEmails";
import { optInValue, requestUpdatesOptIn } from "@/lib/updatesOptIn";
import { findDuplicateListing, persistSubmissionWithRollback } from "@/lib/directorySubmissions";
import {
  cleanSubmissionUrl,
  extractDomain,
  generateSubmissionToken,
  normalizeEmail,
  normalizeListingTier,
} from "@/lib/directorySubmissionToken";

const MAX_SCREENSHOTS = 4;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Public guest & logged-in submission endpoint. Login is NOT required:
 * submitters authenticate via Turnstile, rate limits, honeypot trap, valid
 * founder email, and server-side validated image uploads. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  const contentType = req.headers.get("content-type") || "";
  const isMultipart = contentType.toLowerCase().includes("multipart/form-data");

  let body: Record<string, unknown> = {};
  let screenshotFiles: File[] = [];
  let logoFile: File | null = null;

  if (isMultipart) {
    const formData = await req.formData().catch(() => null);
    if (!formData) return NextResponse.json({ error: "Invalid form submission." }, { status: 400 });
    const rawPayload = formData.get("payload");
    if (typeof rawPayload === "string") {
      try {
        body = JSON.parse(rawPayload) as Record<string, unknown>;
      } catch {
        return NextResponse.json({ error: "Invalid submission payload." }, { status: 400 });
      }
    }
    screenshotFiles = formData
      .getAll("screenshots")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    const maybeLogo = formData.get("logo_file");
    if (maybeLogo instanceof File && maybeLogo.size > 0) logoFile = maybeLogo;
  } else {
    body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  }

  // Hidden honeypot trap: bots filling every input get rejected quietly.
  if (typeof body.hp === "string" && body.hp.trim().length > 0) {
    return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
  }

  const submitterEmail =
    normalizeEmail(body.submitter_email) ?? (session?.email ? normalizeEmail(session.email) : null);
  if (!submitterEmail) {
    return NextResponse.json({ error: "Enter a valid contact email address for review updates." }, { status: 400 });
  }

  const ip =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  if (
    !(await checkRateLimit(`directory-submit-ip:${privateRateLimitKey(ip)}`, 8, 60 * 60 * 1000)) ||
    !(await checkRateLimit(`directory-submit-email:${privateRateLimitKey(submitterEmail)}`, 5, 60 * 60 * 1000))
  ) {
    return NextResponse.json({ error: "Too many submissions right now. Please try again later." }, { status: 429 });
  }

  const humanVerified = await verifyTurnstile(
    typeof body.turnstileToken === "string" ? body.turnstileToken : undefined,
    ip,
  );
  if (!humanVerified) {
    return NextResponse.json({ error: "Could not verify you're human. Please complete the check." }, { status: 400 });
  }

  const cleanedUrl = typeof body.website_url === "string" ? cleanSubmissionUrl(body.website_url) : null;
  if (!cleanedUrl) {
    return NextResponse.json({ error: "Enter a valid website link starting with https://" }, { status: 400 });
  }

  const parsed = await parseToolFields({ ...body, website_url: cleanedUrl });
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { fields } = parsed;

  if (isMultipart) {
    if (screenshotFiles.length < 1 || screenshotFiles.length > MAX_SCREENSHOTS) {
      return NextResponse.json({ error: "Upload between 1 and 4 product screenshots." }, { status: 400 });
    }
    for (const file of screenshotFiles) {
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: `"${file.name}" exceeds the 2 MB screenshot limit.` }, { status: 400 });
      }
    }
    if (logoFile && logoFile.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Custom logo must be under 2 MB." }, { status: 400 });
    }
  }

  const slug = slugify(fields.name);
  if (!slug) return NextResponse.json({ error: "Use letters or numbers in the tool name." }, { status: 400 });

  const duplicate = await findDuplicateListing(fields.website_url, fields.name);
  if (duplicate) {
    const sameOwner =
      (session && duplicate.submitted_by_user_id === session.userId) ||
      (duplicate.submitter_email && duplicate.submitter_email.toLowerCase() === submitterEmail);
    if (sameOwner) {
      return NextResponse.json(
        {
          error: `You already submitted ${duplicate.name}.`,
          existing: {
            id: duplicate.id,
            name: duplicate.name,
            status: duplicate.status,
            listing_tier: duplicate.listing_tier,
            paid: Boolean(duplicate.paid_at),
          },
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: `${duplicate.name} (${extractDomain(fields.website_url)}) is already listed or pending review.` },
      { status: 409 },
    );
  }

  const listingTier = normalizeListingTier(body.listing_tier);
  const uploadedR2Urls: string[] = [];

  const rollbackUploads = async () => {
    if (uploadedR2Urls.length > 0) {
      await Promise.allSettled(uploadedR2Urls.map((url) => deleteFromR2(url)));
    }
  };

  let logoUrl: string | null = null;
  try {
    if (logoFile) {
      const uploadedLogo = await uploadSubmissionImageToR2(logoFile, "directory/logos", {
        maxBytes: MAX_UPLOAD_BYTES,
        maxWidth: 512,
      });
      if ("error" in uploadedLogo) {
        return NextResponse.json({ error: uploadedLogo.error }, { status: 400 });
      }
      logoUrl = uploadedLogo.url;
      uploadedR2Urls.push(uploadedLogo.url);
    } else if (typeof body.logo_url === "string" && body.logo_url.trim()) {
      const rehosted = await rehostImageFromUrl(body.logo_url.trim(), "directory/logos");
      if (rehosted) {
        logoUrl = rehosted;
        uploadedR2Urls.push(rehosted);
      }
    }
    if (!logoUrl) {
      const autoLogo = await findToolLogo(fields.website_url).catch(() => null);
      if (autoLogo) {
        const storedLogo = await uploadDirectoryAsset(autoLogo, "directory/logos").catch(() => null);
        if (storedLogo) {
          logoUrl = storedLogo;
          uploadedR2Urls.push(storedLogo);
        }
      }
    }

    let finalScreenshots = fields.screenshots;
    const finalAlts: Record<string, string> = {};

    if (isMultipart) {
      const altsList = Array.isArray(body.screenshot_alts_list) ? body.screenshot_alts_list : [];
      finalScreenshots = [];
      for (let i = 0; i < screenshotFiles.length; i += 1) {
        const uploadedShot = await uploadSubmissionImageToR2(screenshotFiles[i], "directory/screenshots", {
          maxBytes: MAX_UPLOAD_BYTES,
          maxWidth: 1600,
        });
        if ("error" in uploadedShot) {
          await rollbackUploads();
          return NextResponse.json({ error: uploadedShot.error }, { status: 400 });
        }
        uploadedR2Urls.push(uploadedShot.url);
        finalScreenshots.push(uploadedShot.url);
        const caption = typeof altsList[i] === "string" ? altsList[i].trim().slice(0, 200) : "";
        if (caption) finalAlts[uploadedShot.url] = caption;
      }
    } else if (body.screenshot_alts && typeof body.screenshot_alts === "object") {
      for (const [url, alt] of Object.entries(body.screenshot_alts as Record<string, unknown>)) {
        if (finalScreenshots.includes(url) && typeof alt === "string" && alt.trim()) {
          finalAlts[url] = alt.trim().slice(0, 200);
        }
      }
    }

    const submitterName =
      (typeof body.submitter_name === "string" ? body.submitter_name.trim().slice(0, 120) : "") ||
      (session?.userId
        ? (await pool.query<{ name: string | null }>("SELECT name FROM users WHERE id = $1", [session.userId])).rows[0]?.name || null
        : null);

    const { rawToken, tokenHash, expiresAt } = generateSubmissionToken();

    let tool: { id: number; slug: string; status: string };
    try {
      tool = await persistSubmissionWithRollback({
        slug,
        fields: { ...fields, screenshots: finalScreenshots },
        logoUrl,
        screenshotAlts: finalAlts,
        listingTier,
        submitterEmail,
        submitterName,
        userId: session?.userId ?? null,
        tokenHash,
        tokenExpiresAt: expiresAt,
        uploadedUrls: uploadedR2Urls,
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        return NextResponse.json({ error: "A tool with that name is already in the directory." }, { status: 409 });
      }
      throw err;
    }

    const categoryRow = await pool.query<{ slug: string; name: string }>(
      "SELECT slug, name FROM directory_categories WHERE id = $1",
      [fields.category_id],
    );
    const categorySlug = categoryRow.rows[0]?.slug || "tools";
    const categoryName = categoryRow.rows[0]?.name || "";
    const statusPath = `/tools/submission/${rawToken}`;
    const statusUrl = `${SITE_URL}${statusPath}`;
    const listingTierLabel = listingTier === "paid" ? "No Badge Required ($5 once)" : "Free with Badge ($0)";
    const badgeNote =
      listingTier === "free"
        ? `Free listing next step: add <a href="${SITE_URL}/tools/${categorySlug}/${tool.slug}">Listed on Indish Marketer</a> on your site, then save the page link from your status page.`
        : "Express review selected ($5 one-time fee). We will notify you right after testing.";

    await emitWebhookEvent({
      eventType: "directory_tool.submitted",
      source: "directory_tools",
      sourceRecordId: tool.id,
      contactEmail: submitterEmail,
      contactName: submitterName,
      userId: session?.userId ?? undefined,
      data: {
        tool_id: tool.id,
        tool_name: fields.name,
        website_url: fields.website_url,
        pricing_type: fields.pricing_type,
        listing_tier: listingTier,
        edit_url: statusUrl,
        manage_url: statusUrl,
      },
    }).catch(() => {});

    if (optInValue(body.updates_opt_in)) {
      // A signed-in submitter using their own verified account email has
      // already proven the address; anyone else confirms by email.
      const verified = !!session && normalizeEmail(session.email) === submitterEmail &&
        !!(await pool.query("SELECT 1 FROM users WHERE id = $1 AND email_verified_at IS NOT NULL", [session.userId])).rows[0];
      await requestUpdatesOptIn({ email: submitterEmail, name: submitterName, source: "tool_submission", label: "Tool submission", verified });
    }

    const firstName = (submitterName || "there").trim().split(/\s+/)[0] || "there";
    await sendDirectoryEmail("tool-submission-received", submitterEmail, {
      first_name: firstName,
      tool_name: fields.name,
      website_url: fields.website_url,
      edit_url: statusUrl,
      listing_tier_label: listingTierLabel,
      badge_note: badgeNote,
    }).catch((err) => console.error("Tool received email failed:", err));

    await notifyAdminOfTool(submitterEmail, "submitted a new tool:", fields.name).catch((err) =>
      console.error("Admin tool notify failed:", err),
    );

    raiseInboxAlert({
      kind: "tool_submitted",
      dedupeKey: `tool_submitted:${tool.id}`,
      title: `${fields.name} was submitted to the directory`,
      detail: `From ${submitterEmail} (${listingTier === "paid" ? "$5 No Badge" : "Free with Badge"}).`,
      link: "/console/directory",
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      submission_token: rawToken,
      status_url: statusPath,
      tool: {
        id: tool.id,
        slug: tool.slug,
        status: tool.status,
        name: fields.name,
        tagline: fields.tagline,
        website_url: fields.website_url,
        domain: extractDomain(fields.website_url),
        logo_url: logoUrl,
        screenshots: finalScreenshots,
        screenshot_alts: finalAlts,
        pricing_type: fields.pricing_type,
        pricing_summary: fields.pricing_summary,
        category_slug: categorySlug,
        category_name: categoryName,
        listing_tier: listingTier,
        submitter_email: submitterEmail,
      },
    });
  } catch (err) {
    await rollbackUploads();
    console.error("Directory submission failed cleanly after rollback:", err);
    return NextResponse.json({ error: "Could not save your submission. Please try again." }, { status: 500 });
  }
}
