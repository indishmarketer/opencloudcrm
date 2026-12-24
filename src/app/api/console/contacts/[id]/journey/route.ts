import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { contactJourney } from "@/lib/analyticsReports";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const journey = await contactJourney(id);
  if (!journey) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(journey);
}
