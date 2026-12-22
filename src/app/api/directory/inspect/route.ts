import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, privateRateLimitKey } from "@/lib/rateLimit";
import { assertPublicHostname, readSiteMetadata } from "@/lib/siteMetadata";
import { cleanSubmissionUrl, extractDomain } from "@/lib/directorySubmissionToken";
import { findDuplicateListing } from "@/lib/directorySubmissions";
import { fetchLogoPreviewDataUrl } from "@/lib/logoFetch";

/**
 * Reads a pasted URL and returns prefilled tool details (logo, name, tagline,
 * overview, suggested highlights, pricing guess). Open without login.
 *
 * Protected by:
 * 1) Strict http/https cleanup stripping tracking parameters.
 * 2) Synchronous non-public IP/hostname block + DNS resolution SSRF pinning.
 * 3) Per-IP rate limit.
 * 4) Duplicate active/published domain check before scraping.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const limited = !(await checkRateLimit(`directory-inspect:${privateRateLimitKey(ip)}`, 30, 10 * 60 * 1000));
  if (limited) {
    return NextResponse.json(
      { error: "That is a lot of lookups. Give it a few minutes." },
      { status: 429 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const raw = typeof body.url === "string" ? body.url.trim() : "";
  if (!raw) return NextResponse.json({ error: "Paste your tool's web address." }, { status: 400 });

  const cleanedUrl = cleanSubmissionUrl(raw);
  if (!cleanedUrl) {
    return NextResponse.json({ error: "Enter a valid website address (for example, yourtool.com)." }, { status: 400 });
  }

  const parsed = new URL(cleanedUrl);
  try {
    assertPublicHostname(parsed.hostname);
  } catch {
    return NextResponse.json({ error: "That address is not reachable." }, { status: 400 });
  }

  const domain = extractDomain(cleanedUrl);
  const duplicate = await findDuplicateListing(cleanedUrl);
  if (duplicate) {
    const label = duplicate.status === "published" ? "already published" : "already submitted and awaiting review";
    return NextResponse.json(
      {
        error: `${duplicate.name} (${domain}) is ${label} in our directory.`,
        duplicate: {
          name: duplicate.name,
          status: duplicate.status,
          url: duplicate.status === "published" ? `/tools/${duplicate.category_slug}/${duplicate.slug}` : null,
        },
      },
      { status: 409 },
    );
  }

  try {
    const metadata = await readSiteMetadata(cleanedUrl);
    const finalClean = cleanSubmissionUrl(metadata.url) || metadata.url;
    const logoPreview = await Promise.race([
      fetchLogoPreviewDataUrl(finalClean, metadata.logo).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
    ]);
    return NextResponse.json({
      ...metadata,
      logo_preview: logoPreview,
      url: finalClean,
      domain: extractDomain(finalClean) || domain,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "We could not read that page.";
    const logoPreview = await Promise.race([
      fetchLogoPreviewDataUrl(cleanedUrl, null).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    return NextResponse.json({ error: message, url: cleanedUrl, domain, logo_preview: logoPreview }, { status: 422 });
  }
}
