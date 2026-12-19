import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { getLinkById } from "@/lib/shortLinks";
import { getCategoriesForLink, setLinkCategories } from "@/lib/linkCategories";

type Params = { params: Promise<{ id: string }> };

/** The current categories a link sits in. */
export async function GET(_req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  if (!(await getLinkById(id))) return NextResponse.json({ error: "Short link not found." }, { status: 404 });
  return NextResponse.json({ categories: await getCategoriesForLink(id) });
}

/** Replaces the link's whole category set -- a link can sit in any number
 * of categories, including zero. */
export async function POST(req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  if (!(await getLinkById(id))) return NextResponse.json({ error: "Short link not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const categoryIds = Array.isArray(body.categoryIds) ? body.categoryIds.map(Number) : [];
  await setLinkCategories(id, categoryIds);
  return NextResponse.json({ categories: await getCategoriesForLink(id) });
}
