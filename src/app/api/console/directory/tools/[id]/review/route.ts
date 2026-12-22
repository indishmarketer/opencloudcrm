import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool } from "@/lib/db";
import { deleteFromR2 } from "@/lib/r2Upload";
import { reviewTool, sendApprovedEmail, type ReviewAction } from "@/lib/directoryReview";

const ACTIONS = [
  "approve",
  "request_changes",
  "reject",
  "send_approval_email",
  "waive_fee_and_publish",
  "cleanup_assets",
] as const;

/** Review decisions emit workflow events. A change request sends its written
 * note directly (with a tokenized self-service link for guest submissions).
 * Rejecting with `delete_assets: true` or calling `cleanup_assets` purges
 * uploaded R2 screenshots so rejected items do not accumulate storage. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeRequest(req, "directory_admin:write")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const toolId = Number(id);
  if (!Number.isInteger(toolId)) return NextResponse.json({ error: "Invalid tool." }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const action = body?.action as (typeof ACTIONS)[number];
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: "Invalid action." }, { status: 400 });

  if (action === "send_approval_email") {
    const email = await sendApprovedEmail(toolId);
    return NextResponse.json({ ok: true, email });
  }

  if (action === "cleanup_assets") {
    const row = (
      await pool.query<{ status: string; screenshots: string[]; logo_url: string | null }>(
        "SELECT status, screenshots, logo_url FROM directory_tools WHERE id = $1",
        [toolId],
      )
    ).rows[0];
    if (!row) return NextResponse.json({ error: "Tool not found." }, { status: 404 });
    if (row.status === "published") {
      return NextResponse.json({ error: "Cannot wipe assets on a published tool." }, { status: 400 });
    }
    const assets = [...(row.screenshots || []), ...(row.logo_url ? [row.logo_url] : [])];
    await Promise.allSettled(assets.map((url) => deleteFromR2(url)));
    await pool.query(
      "UPDATE directory_tools SET screenshots = '{}', screenshot_alts = '{}'::jsonb, logo_url = NULL, updated_at = now() WHERE id = $1",
      [toolId],
    );
    return NextResponse.json({ ok: true, deletedCount: assets.length });
  }

  const result = await reviewTool(
    toolId,
    action as ReviewAction,
    typeof body.note === "string" ? body.note : null,
    body?.rating,
  );
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  if (action === "reject" && body?.delete_assets === true) {
    const row = (
      await pool.query<{ screenshots: string[] }>(
        "SELECT screenshots FROM directory_tools WHERE id = $1",
        [toolId],
      )
    ).rows[0];
    const shots = row?.screenshots || [];
    if (shots.length > 0) {
      await Promise.allSettled(shots.map((url) => deleteFromR2(url)));
      await pool.query(
        "UPDATE directory_tools SET screenshots = '{}', screenshot_alts = '{}'::jsonb, updated_at = now() WHERE id = $1",
        [toolId],
      );
    }
  }

  return NextResponse.json(result);
}
