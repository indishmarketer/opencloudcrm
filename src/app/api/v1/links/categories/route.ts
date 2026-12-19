import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { listCategories, createCategory } from "@/lib/linkCategories";

/** Link category folders over the unified API (Bearer token), also wrapped
 * by the MCP tools in src/lib/mcpTools.ts. */
export async function GET(req: NextRequest) {
  const auth = await authorizeRequest(req, "links:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ categories: await listCategories() });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeRequest(req, "links:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const result = await createCategory(body.name, auth.via === "session" ? auth.email : "api");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ category: result.category }, { status: 201 });
}
