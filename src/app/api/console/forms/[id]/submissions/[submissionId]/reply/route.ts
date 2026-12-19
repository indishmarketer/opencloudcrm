import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { replyToFormSubmission } from "@/lib/formSubmission";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; submissionId: string }> }) {
  const adminEmail = await getAdminSessionEmail();
  if (!adminEmail) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, submissionId } = await params;
  const formId = Number(id);
  const subId = Number(submissionId);
  if (!Number.isInteger(formId) || !Number.isInteger(subId)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message : "";
  const fromEmail = typeof body?.fromEmail === "string" ? body.fromEmail.trim().toLowerCase() : "";

  const result = await replyToFormSubmission({ formId, submissionId: subId, adminEmail, fromEmail, message });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, reply: result.reply });
}
