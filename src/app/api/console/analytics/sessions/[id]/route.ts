import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { sessionDetail } from "@/lib/analyticsReports";
import { isUuid } from "@/lib/analyticsTracking";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await sessionDetail(id));
}
