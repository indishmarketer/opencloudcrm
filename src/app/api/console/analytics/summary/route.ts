import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { isRangeKey } from "@/lib/analyticsClassify";
import { isAiProvider, summarizeAnalytics } from "@/lib/analyticsAi";

export const maxDuration = 120;

/** Runs only when the owner clicks "Summarize". */
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (!isRangeKey(body.range) || !isAiProvider(body.provider)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    return NextResponse.json(await summarizeAnalytics(body.range, body.provider));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Summary failed" }, { status: 502 });
  }
}
