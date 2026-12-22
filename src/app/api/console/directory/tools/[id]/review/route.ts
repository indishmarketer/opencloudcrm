import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool } from "@/lib/db";
import { deleteToolR2Assets } from "@/lib/directoryAdminAssets";
import { reviewTool, sendApprovedEmail, type ReviewAction } from "@/lib/directoryReview";

const ACTIONS = [
  "approve",
  "request_changes",
  "reject",
  "send_approval_email",
  "waive_fee_and_publish",
  "cleanup_assets",
] as const;

/** Review decisions emit workflow events. Rejecting sends the decline reason
 * to the submitter and, when `delete_assets` is true, also deletes both the
 * logo and screenshots from Cloudflare R2 so no stale files linger. */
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
    let deletedCount = 0;
    try {
      deletedCount = await deleteToolR2Assets([row.logo_url, ...(row.screenshots || [])], true);
    } catch (err) {
      console.error("Cleanup R2 assets failed:", err);
      return NextResponse.json(
        { error: "Could not delete uploaded files from Cloudflare R2. Please try again." },
        { status: 502 },
      );
    }
    await pool.query(
      "UPDATE directory_tools SET screenshots = '{}', screenshot_alts = '{}'::jsonb, logo_url = NULL, updated_at = now() WHERE id = $1",
      [toolId],
    );
    return NextResponse.json({ ok: true, deletedCount });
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
      await pool.query<{ logo_url: string | null; screenshots: string[] }>(
        "SELECT logo_url, screenshots FROM directory_tools WHERE id = $1",
        [toolId],
      )
    ).rows[0];
    if (row) {
      await deleteToolR2Assets([row.logo_url, ...(row.screenshots || [])], false);
      await pool.query(
        "UPDATE directory_tools SET logo_url = NULL, screenshots = '{}', screenshot_alts = '{}'::jsonb, updated_at = now() WHERE id = $1",
        [toolId],
      );
    }
  }

  return NextResponse.json(result);
}
