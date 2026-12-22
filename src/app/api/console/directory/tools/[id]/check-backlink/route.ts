import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { authorizeRequest } from "@/lib/apiTokens";
import { checkBacklink, listingUrlVariants } from "@/lib/directoryBacklink";

/**
 * "Check badge" in the console: goes to the submitter's badge page (or
 * website_url fallback) and looks for a link back to their listing.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeRequest(req, "directory_admin:write")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const found = await pool.query<{
    slug: string;
    website_url: string;
    badge_page_url: string | null;
    category_slug: string;
  }>(
    `SELECT t.slug, t.website_url, t.badge_page_url, c.slug AS category_slug
     FROM directory_tools t JOIN directory_categories c ON c.id = t.category_id
     WHERE t.id = $1`,
    [id],
  );
  const tool = found.rows[0];
  if (!tool) return NextResponse.json({ error: "No such tool." }, { status: 404 });

  const targetUrl = tool.badge_page_url || tool.website_url;
  const result = await checkBacklink(targetUrl, listingUrlVariants(tool.category_slug, tool.slug));

  await pool.query(
    `UPDATE directory_tools
     SET backlink_checked_at = now(),
         backlink_verified_at = CASE WHEN $2 THEN now() ELSE NULL END,
         backlink_error = $3
     WHERE id = $1`,
    [id, result.found, result.found ? null : result.reason.slice(0, 500)],
  );

  return NextResponse.json({
    ok: true,
    found: result.found,
    checkedUrl: result.checkedUrl,
    reason: result.found ? null : result.reason,
  });
}
