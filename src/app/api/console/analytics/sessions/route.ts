import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { recentSessions } from "@/lib/analyticsReports";

export async function GET(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 50));
  return NextResponse.json({ sessions: await recentSessions(limit) });
}
