import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { listLinksWithStats, createLink, validateLinkInput, serializeLink } from "@/lib/shortLinks";

/** Link shortener over the unified API (Bearer token), also wrapped by the
 * MCP tools in src/lib/mcpTools.ts. Shares src/lib/shortLinks with the
 * console's session-auth routes. */
export async function GET(req: NextRequest) {
  const auth = await authorizeRequest(req, "links:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const links = (await listLinksWithStats()).map((l) => ({ ...serializeLink(l, SITE_URL), total_clicks: l.total_clicks, clicks_28d: l.clicks_28d, conversions: l.conversions, last_clicked_at: l.last_clicked_at }));
  return NextResponse.json({ links });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeRequest(req, "links:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const check = await validateLinkInput(body);
  if (!check.ok) return NextResponse.json({ error: check.error.message, field: check.error.field }, { status: 400 });

  const link = await createLink(
    { slug: check.slug, destination_url: check.destination_url, label: typeof body.label === "string" ? body.label.trim() : "", active: body.active !== false },
    auth.via === "session" ? auth.email : "api",
  );
  return NextResponse.json({ link: serializeLink(link, SITE_URL) }, { status: 201 });
}
