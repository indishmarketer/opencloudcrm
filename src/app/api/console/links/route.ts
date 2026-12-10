import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { requestOrigin } from "@/lib/requestOrigin";
import { listLinksWithStats, createLink, validateLinkInput } from "@/lib/shortLinks";

/** Console link-shortener API (session auth). The matching /api/v1/links
 * surface (Bearer token) backs the MCP tools; both share src/lib/shortLinks. */
export async function GET() {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ links: await listLinksWithStats() });
}

export async function POST(req: NextRequest) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const check = await validateLinkInput(body);
  if (!check.ok) return NextResponse.json({ error: check.error.message, field: check.error.field }, { status: 400 });

  const link = await createLink(
    { slug: check.slug, destination_url: check.destination_url, label: typeof body.label === "string" ? body.label.trim() : "", active: body.active !== false },
    email,
  );
  return NextResponse.json({ link, short_url: `${requestOrigin(req)}/${link.slug}` }, { status: 201 });
}
