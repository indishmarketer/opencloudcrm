import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { isRangeKey } from "@/lib/analyticsClassify";
import { getFirstPartyReport } from "@/lib/analyticsReports";
import { getCachedSources } from "@/lib/analyticsSources";
import { publicAnalyticsSettings } from "@/lib/analyticsSettings";
import { AI_PROVIDERS, availableAiProviders, latestSummary } from "@/lib/analyticsAi";
import { clientIp, isExcludedIp } from "@/lib/analyticsTracking";

/** Everything the analytics page shows for one range. First-party numbers
 * are computed from our own tables; external sources are the last saved
 * copy for that range. No external API is called here. */
export async function GET(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rangeParam = req.nextUrl.searchParams.get("range");
  const range = isRangeKey(rangeParam) ? rangeParam : "7d";
  const includeInternal = req.nextUrl.searchParams.get("internal") === "1";
  const ip = clientIp(req.headers);
  const [report, external, settings, summary, ipExcluded] = await Promise.all([
    getFirstPartyReport(range, includeInternal),
    getCachedSources(range),
    publicAnalyticsSettings(),
    latestSummary(range),
    isExcludedIp(ip).catch(() => false),
  ]);
  return NextResponse.json({
    range, report, external, settings, summary,
    aiProviders: availableAiProviders().map((p) => ({ id: p, label: AI_PROVIDERS[p].label })),
    me: { ip, ipExcluded },
  });
}
