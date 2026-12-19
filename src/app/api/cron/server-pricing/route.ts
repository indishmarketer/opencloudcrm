import { timingSafeEqual } from "node:crypto";
import { dispatchPriceImports } from "@/lib/servers/imports";

export async function POST(req: Request) {
  const expected = process.env.CRON_SECRET ? Buffer.from(`Bearer ${process.env.CRON_SECRET}`) : null;
  const supplied = Buffer.from(req.headers.get("authorization") ?? "");
  if (!expected || expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try { return Response.json({ ok: true, ...await dispatchPriceImports() }, { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "Pricing import dispatch failed." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
