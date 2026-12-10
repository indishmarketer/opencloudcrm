import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { getLinkById, addConversion, deleteConversion } from "@/lib/shortLinks";

type Params = { params: Promise<{ id: string }> };

/** Manual sale/conversion logging against a link, so the dashboard can show
 * which placement actually earned, not just clicks. */
export async function POST(req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const link = await getLinkById(id);
  if (!link) return NextResponse.json({ error: "Short link not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const amountRaw = body.amount;
  let amount: number | null = null;
  if (amountRaw !== undefined && amountRaw !== null && amountRaw !== "") {
    const n = Number(amountRaw);
    if (!Number.isFinite(n) || n < 0) return NextResponse.json({ error: "Enter a valid amount." }, { status: 400 });
    amount = n;
  }
  const currency = typeof body.currency === "string" && body.currency.trim() ? body.currency.trim().toUpperCase().slice(0, 8) : "USD";
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
  const occurred_at = typeof body.occurred_at === "string" && body.occurred_at.trim() ? body.occurred_at.trim() : null;

  await addConversion(id, { amount, currency, note, occurred_at }, email);
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = Number((await params).id);
  const conversionId = Number(new URL(req.url).searchParams.get("conversionId"));
  if (!conversionId) return NextResponse.json({ error: "conversionId is required." }, { status: 400 });

  const removed = await deleteConversion(id, conversionId);
  if (!removed) return NextResponse.json({ error: "Conversion not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
