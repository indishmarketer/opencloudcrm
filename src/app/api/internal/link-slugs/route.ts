import { NextResponse } from "next/server";
import { listActiveSlugs } from "@/lib/shortLinks";

export const dynamic = "force-dynamic";

/** The set of currently-active short-link slugs, read by src/proxy.ts to
 * decide (from an in-memory cache it refreshes on a short interval) whether
 * a bare root path should be rewritten to the resolver. Kept out of the
 * proxy's own bundle on purpose: the proxy fronts the whole site, so the
 * heavy pg dependency stays here in a normal route handler and the proxy
 * only does a cheap fetch + Set lookup. Returns slug strings only, never
 * destinations. */
export async function GET() {
  try {
    const slugs = await listActiveSlugs();
    return NextResponse.json({ slugs }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  } catch {
    return NextResponse.json({ slugs: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
