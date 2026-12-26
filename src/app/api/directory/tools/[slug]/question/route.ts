import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getPublishedToolBySlug } from "@/lib/directory";
import { checkRateLimit, privateRateLimitKey } from "@/lib/rateLimit";
import { verifyTurnstile } from "@/lib/turnstile";
import { raiseInboxAlert } from "@/lib/systemAlerts";
import { optInValue, requestUpdatesOptIn } from "@/lib/updatesOptIn";

/** Public endpoint for visitors clicking "Ask a Question" on a tool page. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const allowed = await checkRateLimit(`directory-question:${privateRateLimitKey(ip)}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: "Too many questions sent recently. Please try again shortly." }, { status: 429 });
  }

  const { slug } = await params;
  const tool = await getPublishedToolBySlug(slug);
  if (!tool) return NextResponse.json({ error: "Tool not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 200) : "";
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 2000) : "";

  if (!name) return NextResponse.json({ error: "Enter your name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (question.length < 5) return NextResponse.json({ error: "Enter a question (at least 5 characters)." }, { status: 400 });

  const humanVerified = await verifyTurnstile(body.turnstileToken, ip === "unknown" ? undefined : ip);
  if (!humanVerified) {
    return NextResponse.json({ error: "Could not verify you're human." }, { status: 400 });
  }

  const result = await pool.query<{ id: number }>(
    `INSERT INTO directory_tool_questions (tool_id, asker_name, asker_email, question)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [tool.id, name, email, question],
  );
  const questionId = result.rows[0].id;

  // A question alone does not make someone a contact; ticking the updates
  // box does.
  if (optInValue(body.updatesOptIn)) {
    await requestUpdatesOptIn({ email, name, source: "form", label: "Tool question" });
  }

  void raiseInboxAlert({
    kind: "directory_question",
    dedupeKey: `directory_question:${questionId}`,
    title: `New question on ${tool.name}`,
    detail: `${name} (${email}): ${question.slice(0, 240)}`,
    link: "/console/directory?tab=questions",
  });

  return NextResponse.json({ ok: true, id: questionId });
}
