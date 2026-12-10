import { NextRequest, NextResponse } from "next/server";
import { normalizeCountry } from "@/lib/countries";
import { requestOrigin } from "@/lib/requestOrigin";
import { getActiveLinkBySlug, recordClick, classifySource, isBotUserAgent, isNonHumanRequest, cleanSourceTag } from "@/lib/shortLinks";

export const dynamic = "force-dynamic";

/** Public short-link resolver. src/proxy.ts rewrites a bare root slug
 * (indishmarketer.com/higgsfield) to this route; it's also directly
 * reachable at /api/l/<slug>. It looks the slug up live (so a deactivated
 * or deleted link stops working immediately), records the click, and
 * 302-redirects to the stored destination with the full referral URL
 * intact. 302, not 301, so browsers never cache it and every click is
 * counted. Click logging is best-effort -- a DB hiccup must never stop the
 * visitor reaching the merchant. */
type Params = { params: Promise<{ slug: string }> };

// noindex on every response: short links are private tracking URLs, never
// meant for search engines. They are not in the sitemap, but this also tells
// any crawler that follows one shared externally not to index the redirect.
const NOINDEX = { "X-Robots-Tag": "noindex" };

function redirect(url: string): Response {
  return NextResponse.redirect(url, { status: 302, headers: NOINDEX });
}

async function resolve(req: NextRequest, { params }: Params): Promise<Response> {
  const { slug } = await params;
  const link = await getActiveLinkBySlug(slug).catch(() => null);

  if (!link) {
    // A slug the proxy thought was live but that has since been removed
    // (or a direct hit on a bad slug). Send them to the home page rather
    // than a dead end.
    return redirect(new URL("/", requestOrigin(req)).toString());
  }

  // Count only real human clicks. GET carries the click (HEAD is link
  // checkers/previews); bots and datacenter fetchers are skipped so they
  // don't show up as phantom "United States / Direct" clicks.
  const userAgent = req.headers.get("user-agent");
  const nonHuman = isBotUserAgent(userAgent) || isNonHumanRequest({
    purpose: req.headers.get("purpose"),
    secPurpose: req.headers.get("sec-purpose"),
    xPurpose: req.headers.get("x-purpose"),
    xMoz: req.headers.get("x-moz"),
    secFetchMode: req.headers.get("sec-fetch-mode"),
    secFetchDest: req.headers.get("sec-fetch-dest"),
  });
  if (req.method === "GET" && !nonHuman) {
    try {
      const referrer = req.headers.get("referer");
      // An explicit ?s= / ?src= / ?utm_source= tag wins over the referrer,
      // which most platforms strip; fall back to classifying the referrer.
      const tag = cleanSourceTag(
        req.nextUrl.searchParams.get("s") ||
          req.nextUrl.searchParams.get("src") ||
          req.nextUrl.searchParams.get("utm_source"),
      );
      await recordClick(link.id, {
        country: normalizeCountry(req.headers.get("cf-ipcountry")),
        source: tag || classifySource(referrer, new URL(requestOrigin(req)).hostname),
        referrer,
        userAgent,
      });
    } catch {
      // swallow -- never block the redirect on a logging failure
    }
  }

  return redirect(link.destination_url);
}

export { resolve as GET, resolve as HEAD };
