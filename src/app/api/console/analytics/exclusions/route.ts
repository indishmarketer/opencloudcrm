import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { invalidateExclusionCache, parseCidr } from "@/lib/analyticsTracking";

async function list() {
  const { rows } = await pool.query("SELECT id, cidr, label, created_at FROM analytics_exclusions ORDER BY created_at DESC");
  return rows;
}

export async function GET() {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ exclusions: await list() });
}

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const cidr = typeof body.cidr === "string" ? body.cidr.trim() : "";
  const parsed = parseCidr(cidr);
  if (!parsed) return NextResponse.json({ error: "Enter an IP address like 203.0.113.7 or a range like 203.0.113.0/24." }, { status: 400 });
  const normalized = `${parsed[0].toString()}/${parsed[1]}`;
  await pool.query(
    "INSERT INTO analytics_exclusions (cidr, label) VALUES ($1, $2) ON CONFLICT (cidr) DO UPDATE SET label = EXCLUDED.label",
    [normalized, typeof body.label === "string" ? body.label.trim().slice(0, 80) || null : null],
  );
  // Only new traffic is affected: IPs are never stored, so past sessions
  // from that address cannot be matched afterwards.
  invalidateExclusionCache();
  return NextResponse.json({ exclusions: await list() });
}

export async function DELETE(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await pool.query("DELETE FROM analytics_exclusions WHERE id = $1", [id]);
  invalidateExclusionCache();
  return NextResponse.json({ exclusions: await list() });
}
