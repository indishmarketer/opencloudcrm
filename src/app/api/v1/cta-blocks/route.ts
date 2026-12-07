import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { authorizeRequest } from "@/lib/apiTokens";
import { listCtaBlocks, createCtaBlock, normalizeCtaBlockInput } from "@/lib/blogCtaBlocks";

/** Reusable CTA blocks: a dual-button call-to-action card a blog post
 * embeds via a `<div data-cta-block="ID"></div>` placeholder, editable as
 * structured fields here (console UI or MCP) instead of hand-edited raw
 * HTML -- see src/lib/blogCtaBlocks.ts for how a placeholder expands. */
export async function GET(req: NextRequest) {
  const auth = await authorizeRequest(req, "blog:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ ctaBlocks: await listCtaBlocks() });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeRequest(req, "blog:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const input = normalizeCtaBlockInput(body);
  if (!input.name) return NextResponse.json({ error: "Give this CTA block a name (an internal label, not shown to visitors)." }, { status: 400 });

  const ctaBlock = await createCtaBlock(input);
  revalidatePath("/", "layout");
  return NextResponse.json({ ctaBlock }, { status: 201 });
}
