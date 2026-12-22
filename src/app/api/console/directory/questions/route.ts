import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool } from "@/lib/db";

export async function GET(req: NextRequest) {
  if (!(await authorizeRequest(req, "directory_admin:read")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await pool.query(
    `SELECT q.id, q.tool_id, t.name AS tool_name, t.slug AS tool_slug, c.slug AS category_slug,
            q.asker_name, q.asker_email, q.question, q.answer, q.status, q.answered_at, q.created_at
     FROM directory_tool_questions q
     JOIN directory_tools t ON t.id = q.tool_id
     JOIN directory_categories c ON c.id = t.category_id
     ORDER BY CASE WHEN q.status = 'pending' THEN 0 ELSE 1 END, q.created_at DESC`,
  );
  return NextResponse.json({ questions: result.rows });
}
