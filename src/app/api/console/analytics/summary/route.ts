import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { isRangeKey } from "@/lib/analyticsClassify";
import { deleteSummary, getSummary, isAiProvider, isModelFor, startSummary } from "@/lib/analyticsAi";

/** Starts a background summary (only when the owner clicks). Returns the
 * job id straight away; the page polls GET ?id= until it is done. */
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (!isRangeKey(body.range) || !isAiProvider(body.provider) || !(await isModelFor(body.provider, body.model))) {
    return NextResponse.json({ error: "Choose a model first." }, { status: 400 });
  }
  const id = await startSummary(body.range, body.provider, body.model);
  return NextResponse.json({ id, status: "running" });
}

export async function GET(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const summary = await getSummary(id);
  return summary ? NextResponse.json(summary) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

/** Erases a saved summary from the server. */
export async function DELETE(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await deleteSummary(id);
  return NextResponse.json({ ok: true });
}
