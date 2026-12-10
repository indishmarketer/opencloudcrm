import { NextResponse } from "next/server";
import { getAdminSessionEmail } from "@/lib/auth";
import { getGlobalAnalytics } from "@/lib/shortLinks";

/** Global analytics across every short link (the Analytics tab's default
 * view). Per-link analytics come from /api/console/links/[id]. */
export async function GET() {
  const email = await getAdminSessionEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ analytics: await getGlobalAnalytics() });
}
