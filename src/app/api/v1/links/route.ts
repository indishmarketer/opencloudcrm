import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { listLinksWithStats, createLink, validateLinkInput, serializeLink } from "@/lib/shortLinks";
import { getCategoriesForAllLinks, setLinkCategories } from "@/lib/linkCategories";

/** Link shortener over the unified API (Bearer token), also wrapped by the
 * MCP tools in src/lib/mcpTools.ts. Shares src/lib/shortLinks with the
 * console's session-auth routes. */
export async function GET(req: NextRequest) {
  const auth = await authorizeRequest(req, "links:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [links, categoriesByLink] = await Promise.all([listLinksWithStats(), getCategoriesForAllLinks()]);
  return NextResponse.json({
    links: links.map((l) => ({
      ...serializeLink(l, SITE_URL),
      total_clicks: l.total_clicks,
      clicks_28d: l.clicks_28d,
      conversions: l.conversions,
      last_clicked_at: l.last_clicked_at,
      categories: categoriesByLink.get(l.id) ?? [],
    })),
  });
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
  if (Array.isArray(body.categoryIds) && body.categoryIds.length > 0) {
    await setLinkCategories(link.id, body.categoryIds.map(Number));
  }
  return NextResponse.json({ link: serializeLink(link, SITE_URL) }, { status: 201 });
}
