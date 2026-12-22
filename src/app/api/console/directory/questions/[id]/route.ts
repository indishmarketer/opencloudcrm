import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/escapeHtml";
import { SITE_NAME } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeRequest(req, "directory_admin:write")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const questionId = Number(id);
  if (!Number.isInteger(questionId)) {
    return NextResponse.json({ error: "Invalid question." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const status = body.status === "dismissed" ? "dismissed" : body.status === "pending" ? "pending" : "answered";
  const answer = typeof body.answer === "string" ? body.answer.trim().slice(0, 4000) : "";

  if (status === "answered" && !answer) {
    return NextResponse.json({ error: "Enter an answer before saving." }, { status: 400 });
  }

  const updated = await pool.query<{
    id: number;
    tool_id: number;
    asker_name: string;
    asker_email: string;
    question: string;
    answer: string | null;
    status: string;
  }>(
    `UPDATE directory_tool_questions
     SET answer = CASE WHEN $1 = 'answered' THEN $2 ELSE answer END,
         status = $1,
         answered_at = CASE WHEN $1 = 'answered' THEN now() ELSE answered_at END
     WHERE id = $3
     RETURNING id, tool_id, asker_name, asker_email, question, answer, status`,
    [status, answer || null, questionId],
  );
  if (!updated.rowCount) return NextResponse.json({ error: "Question not found." }, { status: 404 });

  const row = updated.rows[0];
  if (status === "answered" && body.sendEmail !== false) {
    const toolRes = await pool.query<{ name: string; slug: string; category_slug: string }>(
      `SELECT t.name, t.slug, c.slug AS category_slug
       FROM directory_tools t JOIN directory_categories c ON c.id = t.category_id
       WHERE t.id = $1`,
      [row.tool_id],
    );
    const tool = toolRes.rows[0];
    if (tool) {
      const toolUrl = `${SITE_URL}/tools/${tool.category_slug}/${tool.slug}`;
      const html = `<p>Hi ${escapeHtml(row.asker_name)},</p>
<p>Thanks for your question about <strong>${escapeHtml(tool.name)}</strong>:</p>
<blockquote style="margin:12px 0;padding:10px 14px;border-left:3px solid #e2e2e0;color:#4b4b4b;">${escapeHtml(row.question)}</blockquote>
<p>${escapeHtml(answer).replace(/\n/g, "<br>")}</p>
<p><a href="${escapeHtml(toolUrl)}">View ${escapeHtml(tool.name)} on ${escapeHtml(SITE_NAME)}</a></p>`;
      await sendEmail({
        to: row.asker_email,
        subject: `Answer to your question about ${tool.name} — ${SITE_NAME}`,
        html,
        purpose: "transactional",
      }).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true, question: row });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeRequest(req, "directory_admin:write")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const questionId = Number(id);
  if (!Number.isInteger(questionId)) {
    return NextResponse.json({ error: "Invalid question." }, { status: 400 });
  }
  await pool.query("DELETE FROM directory_tool_questions WHERE id = $1", [questionId]);
  return NextResponse.json({ ok: true });
}
