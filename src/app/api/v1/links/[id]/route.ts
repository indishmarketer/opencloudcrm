import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { getLinkById, updateLink, deleteLink, getLinkAnalytics, validateLinkInput, serializeLink } from "@/lib/shortLinks";
import { getCategoriesForLink, setLinkCategories } from "@/lib/linkCategories";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "links:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const link = await getLinkById(id);
  if (!link) return NextResponse.json({ error: "Short link not found." }, { status: 404 });
  const [analytics, categories] = await Promise.all([getLinkAnalytics(id), getCategoriesForLink(id)]);
  return NextResponse.json({ link: serializeLink(link, SITE_URL), analytics, categories });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "links:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const existing = await getLinkById(id);
  if (!existing) return NextResponse.json({ error: "Short link not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const check = await validateLinkInput(
    { slug: body.slug ?? existing.slug, destination_url: body.destination_url ?? existing.destination_url },
    id,
  );
  if (!check.ok) return NextResponse.json({ error: check.error.message, field: check.error.field }, { status: 400 });

  const link = await updateLink(id, {
    slug: check.slug,
    destination_url: check.destination_url,
    label: typeof body.label === "string" ? body.label.trim() : existing.label,
    active: body.active === undefined ? existing.active : body.active !== false,
  });
  if (Array.isArray(body.categoryIds)) {
    await setLinkCategories(id, body.categoryIds.map(Number));
  }
  return NextResponse.json({ link: serializeLink(link!, SITE_URL) });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "links:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const removed = await deleteLink(id);
  if (!removed) return NextResponse.json({ error: "Short link not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
