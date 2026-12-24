import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { isRangeKey } from "@/lib/analyticsClassify";
import { EXTERNAL_SOURCES, isExternalSource, refreshSource } from "@/lib/analyticsSources";

/** The only route that calls external analytics APIs, and only for the
 * sources and range the owner asked for. Clarity is never part of "all"
 * because of its 10-calls-a-day limit; it has its own button. */
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (!isRangeKey(body.range)) return NextResponse.json({ error: "Invalid range" }, { status: 400 });
  const sources = body.source === "all"
    ? EXTERNAL_SOURCES.filter((s) => s !== "clarity")
    : isExternalSource(body.source) ? [body.source] : null;
  if (!sources) return NextResponse.json({ error: "Invalid source" }, { status: 400 });
  const results = await Promise.all(sources.map(async (s) => [s, await refreshSource(s, body.range)] as const));
  return NextResponse.json({ results: Object.fromEntries(results) });
}
