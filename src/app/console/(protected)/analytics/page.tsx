import { cookies } from "next/headers";
import ConsoleAnalytics from "@/components/ConsoleAnalytics";
import { ANALYTICS_TABS, ANALYTICS_VIEW_COOKIE, type AnalyticsTab } from "@/lib/analyticsView";
import { isRangeKey, type RangeKey } from "@/lib/analyticsClassify";

/** The last chosen period, tab and test-visit switch survive a refresh,
 * the back button and a new login: the URL wins (shareable, back/forward),
 * then the view cookie the dashboard writes on every change. */
export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const saved = new URLSearchParams((await cookies()).get(ANALYTICS_VIEW_COOKIE)?.value || "");
  const pick = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : saved.get(k) || undefined);
  const range = pick("range");
  const tab = pick("tab");
  const test = pick("test");
  return (
    <ConsoleAnalytics
      initialRange={(isRangeKey(range) ? range : "7d") as RangeKey}
      initialTab={(ANALYTICS_TABS as readonly string[]).includes(tab || "") ? (tab as AnalyticsTab) : "overview"}
      initialIncludeTest={test === "1"}
    />
  );
}
