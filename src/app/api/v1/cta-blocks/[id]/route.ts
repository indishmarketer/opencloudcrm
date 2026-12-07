import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { authorizeRequest } from "@/lib/apiTokens";
import { getCtaBlock, updateCtaBlock, deleteCtaBlock, normalizeCtaBlockInput } from "@/lib/blogCtaBlocks";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "blog:read");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ctaBlock = await getCtaBlock(id);
  if (!ctaBlock) return NextResponse.json({ error: "CTA block not found." }, { status: 404 });
  return NextResponse.json({ ctaBlock });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "blog:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await getCtaBlock(id);
  if (!existing) return NextResponse.json({ error: "CTA block not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const input = normalizeCtaBlockInput({
    name: body.name ?? existing.name,
    headingPlain: body.headingPlain ?? existing.headingPlain,
    headingAccent: body.headingAccent ?? existing.headingAccent,
    subheading: body.subheading ?? existing.subheading,
    disclosure: body.disclosure ?? existing.disclosure,
    buttons: body.buttons ?? existing.buttons,
  });
  if (!input.name) return NextResponse.json({ error: "Give this CTA block a name (an internal label, not shown to visitors)." }, { status: 400 });

  const ctaBlock = await updateCtaBlock(id, input);
  revalidatePath("/", "layout");
  return NextResponse.json({ ctaBlock });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await authorizeRequest(req, "blog:write");
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ok = await deleteCtaBlock(id);
  if (!ok) return NextResponse.json({ error: "CTA block not found." }, { status: 404 });
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
