import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { listCategories, createCategory } from "@/lib/linkCategories";

/** Console link-category API (session auth). The matching /api/v1/links/
 * categories surface (Bearer token) backs the MCP tools. */
export async function GET() {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ categories: await listCategories() });
}

export async function POST(req: NextRequest) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const result = await createCategory(body.name, email);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ category: result.category }, { status: 201 });
}
