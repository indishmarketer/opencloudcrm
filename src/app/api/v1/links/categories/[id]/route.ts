import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { getCategoryById, updateCategory, deleteCategory, listLinksInCategory, getCategoryAnalytics } from "@/lib/linkCategories";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { serializeLink } from "@/lib/shortLinks";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "links:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const category = await getCategoryById(id);
  if (!category) return NextResponse.json({ error: "Category not found." }, { status: 404 });

  const [links, analytics] = await Promise.all([listLinksInCategory(id), getCategoryAnalytics(id)]);
  return NextResponse.json({
    category,
    links: links.map((l) => serializeLink(l, SITE_URL)),
    analytics,
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "links:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  if (!(await getCategoryById(id))) return NextResponse.json({ error: "Category not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const result = await updateCategory(id, body.name);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ category: result.category });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "links:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const removed = await deleteCategory(id);
  if (!removed) return NextResponse.json({ error: "Category not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
