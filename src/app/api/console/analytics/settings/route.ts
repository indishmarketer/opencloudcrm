import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { isSettingKey, publicAnalyticsSettings, saveAnalyticsSetting } from "@/lib/analyticsSettings";

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (!isSettingKey(body.key)) return NextResponse.json({ error: "Unknown setting" }, { status: 400 });
  const value = typeof body.value === "string" ? body.value.slice(0, 4000) : null;
  if (body.key === "yandexRelayUrl" && value && !/^https:\/\/\S+$/.test(value.trim())) {
    return NextResponse.json({ error: "Relay URL must start with https://" }, { status: 400 });
  }
  if (body.key === "clarityProjectId" && value && !/^[a-z0-9]{5,20}$/i.test(value.trim())) {
    return NextResponse.json({ error: "That does not look like a Clarity project id." }, { status: 400 });
  }
  await saveAnalyticsSetting(body.key, value);
  return NextResponse.json({ settings: await publicAnalyticsSettings() });
}
