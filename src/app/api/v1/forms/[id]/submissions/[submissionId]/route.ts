import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { deleteFormSubmission, getFormBySlug } from "@/lib/forms";
import { replyToFormSubmission } from "@/lib/formSubmission";

type Params = { params: Promise<{ id: string; submissionId: string }> };

async function resolveFormId(rawId: string): Promise<number | null> {
  const numId = Number(rawId);
  if (Number.isInteger(numId) && numId > 0) return numId;
  const form = await getFormBySlug(rawId);
  return form ? form.id : null;
}

/** Replies to one recorded response by email, from one of the site's own
 * verified sending addresses (see src/lib/emailSenders.ts). */
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "forms:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, submissionId } = await params;
  const formId = await resolveFormId(id);
  if (!formId) return NextResponse.json({ error: "Form not found." }, { status: 404 });

  const numericSubmissionId = Number(submissionId);
  if (!Number.isInteger(numericSubmissionId) || numericSubmissionId < 1) {
    return NextResponse.json({ error: "Invalid submission id." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message : "";
  const fromEmail = typeof body?.fromEmail === "string" ? body.fromEmail.trim().toLowerCase() : "";

  const result = await replyToFormSubmission({
    formId,
    submissionId: numericSubmissionId,
    adminEmail: auth.via === "session" ? auth.email : "api",
    fromEmail,
    message,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, reply: result.reply });
}

/** Removes one recorded response. Scoped to the form in the path, so a
 * submission id from another form can't be deleted through it. */
export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "forms:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, submissionId } = await params;
  const formId = await resolveFormId(id);
  if (!formId) return NextResponse.json({ error: "Form not found." }, { status: 404 });

  const numericSubmissionId = Number(submissionId);
  if (!Number.isInteger(numericSubmissionId) || numericSubmissionId < 1) {
    return NextResponse.json({ error: "Invalid submission id." }, { status: 400 });
  }

  const deleted = await deleteFormSubmission(formId, numericSubmissionId);
  if (!deleted) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
