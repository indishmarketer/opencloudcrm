import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { getCategoryById, updateCategory, deleteCategory, listLinksInCategory, getCategoryAnalytics, getCategoriesForAllLinks } from "@/lib/linkCategories";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const category = await getCategoryById(id);
  if (!category) return NextResponse.json({ error: "Category not found." }, { status: 404 });

  const [links, analytics, categoriesByLink] = await Promise.all([
    listLinksInCategory(id),
    getCategoryAnalytics(id),
    getCategoriesForAllLinks(),
  ]);
  return NextResponse.json({
    category,
    links: links.map((l) => ({ ...l, categories: categoriesByLink.get(l.id) ?? [] })),
    analytics,
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  if (!(await getCategoryById(id))) return NextResponse.json({ error: "Category not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const result = await updateCategory(id, body.name);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ category: result.category });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const removed = await deleteCategory(id);
  if (!removed) return NextResponse.json({ error: "Category not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
