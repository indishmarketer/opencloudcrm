import { google } from "googleapis";
import { pool } from "@/lib/db";
import { SITE_URL, SITE_HOSTNAME } from "@/lib/liveSiteUrl";
import { getAnalyticsSettings } from "@/lib/analyticsSettings";
import { rangeBounds, type RangeKey } from "@/lib/analyticsClassify";

// External analytics and search sources (GA4, Search Console, Bing,
// Yandex Webmaster, Microsoft Clarity). Each one is fetched live ONLY when
// the owner clicks "Refresh" for a source and date range in
// /console/analytics, never on a schedule or an ordinary page view. The
// result is stored in analytics_cache under "<source>:<range>", and every
// normal page view reads that copy back. Clarity additionally has a hard
// daily quota (10 export calls per project), enforced in analytics_api_quota.

export const EXTERNAL_SOURCES = ["ga4", "search_console", "bing", "yandex", "clarity"] as const;
export type ExternalSource = (typeof EXTERNAL_SOURCES)[number];
export function isExternalSource(v: unknown): v is ExternalSource {
  return typeof v === "string" && (EXTERNAL_SOURCES as readonly string[]).includes(v);
}

type Row = Record<string, string | number>;
type SourceResult = Record<string, unknown> & { error?: string };

function getGoogleAuth(scopes: string[]) {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  return new google.auth.GoogleAuth({ credentials: JSON.parse(raw), scopes });
}

const GA4_PROPERTY = `properties/${process.env.GA4_PROPERTY_ID || "493136579"}`;
const GSC_SITE = `sc-domain:${SITE_HOSTNAME}`;

function errorOf(e: unknown, fallback: string) {
  return { error: e instanceof Error ? e.message : fallback };
}

// ── Google Analytics 4 ──────────────────────────────────────────────────
async function fetchGA4(range: RangeKey): Promise<SourceResult> {
  const auth = getGoogleAuth(["https://www.googleapis.com/auth/analytics.readonly"]);
  if (!auth) return { error: "Google service account not configured." };
  const b = rangeBounds(range);
  try {
    const client = await auth.getClient();
    const data = google.analyticsdata({ version: "v1beta", auth: client as never });
    const dateRanges = [{ startDate: b.startDate, endDate: b.endDate }];
    const report = (dimension: string | null, metrics: string[], limit = 15, orderMetric?: string) =>
      data.properties.runReport({
        property: GA4_PROPERTY,
        requestBody: {
          dateRanges,
          dimensions: dimension ? [{ name: dimension }] : undefined,
          metrics: metrics.map((name) => ({ name })),
          orderBys: dimension === "date"
            ? [{ dimension: { dimensionName: "date" } }]
            : orderMetric ? [{ metric: { metricName: orderMetric }, desc: true }] : undefined,
          limit: String(limit),
        },
      });
    const toRows = (res: Awaited<ReturnType<typeof report>>, dimKey: string | null, metricKeys: string[]): Row[] =>
      (res.data.rows || []).map((r) => {
        const out: Row = {};
        if (dimKey) out[dimKey] = r.dimensionValues?.[0]?.value || "";
        metricKeys.forEach((k, i) => { out[k] = Number(r.metricValues?.[i]?.value || 0); });
        return out;
      });

    const [summary, channels, countries, landing, sources, pages, devices, daily] = await Promise.all([
      report(null, ["sessions", "totalUsers", "newUsers", "engagedSessions", "engagementRate", "bounceRate", "averageSessionDuration", "screenPageViews", "keyEvents"]),
      report("sessionDefaultChannelGroup", ["sessions", "engagedSessions", "keyEvents"], 15, "sessions"),
      report("country", ["sessions", "totalUsers"], 15, "sessions"),
      report("landingPage", ["sessions", "engagementRate", "keyEvents"], 15, "sessions"),
      report("sessionSourceMedium", ["sessions", "engagedSessions"], 15, "sessions"),
      report("pagePath", ["screenPageViews", "userEngagementDuration"], 15, "screenPageViews"),
      report("deviceCategory", ["sessions"], 5, "sessions"),
      b.days > 1 ? report("date", ["sessions", "totalUsers"], 100) : Promise.resolve(null),
    ]);
    const s = summary.data.rows?.[0]?.metricValues || [];
    const n = (i: number) => Number(s[i]?.value || 0);
    return {
      sessions: n(0), users: n(1), newUsers: n(2), engagedSessions: n(3), engagementRate: n(4),
      bounceRate: n(5), avgSessionSeconds: n(6), pageViews: n(7), keyEvents: n(8),
      channels: toRows(channels, "channel", ["sessions", "engaged", "keyEvents"]),
      countries: toRows(countries, "country", ["sessions", "users"]),
      landingPages: toRows(landing, "page", ["sessions", "engagementRate", "keyEvents"]),
      sourceMedium: toRows(sources, "source", ["sessions", "engaged"]),
      pages: toRows(pages, "page", ["views", "engagementSeconds"]),
      devices: toRows(devices, "device", ["sessions"]),
      daily: daily ? toRows(daily, "date", ["sessions", "users"]) : [],
    };
  } catch (e) {
    return errorOf(e, "GA4 fetch failed.");
  }
}

// ── Google Search Console ───────────────────────────────────────────────
async function fetchSearchConsole(range: RangeKey): Promise<SourceResult> {
  const auth = getGoogleAuth(["https://www.googleapis.com/auth/webmasters.readonly"]);
  if (!auth) return { error: "Google service account not configured." };
  const b = rangeBounds(range);
  try {
    const client = await auth.getClient();
    const wm = google.webmasters({ version: "v3", auth: client as never });
    // dataState "all" includes the last ~2 days of fresh, still-settling data,
    // without which "Today" and "Yesterday" would always be empty.
    const q = (dimensions: string[] | undefined, rowLimit: number) =>
      wm.searchanalytics.query({ siteUrl: GSC_SITE, requestBody: { startDate: b.startDate, endDate: b.endDate, dimensions, rowLimit, dataState: "all" } });
    const [totals, queries, pages, countries, devices, daily] = await Promise.all([
      q(undefined, 1), q(["query"], 50), q(["page"], 25), q(["country"], 15), q(["device"], 5),
      b.days > 1 ? q(["date"], 100) : Promise.resolve(null),
    ]);
    const map = (res: Awaited<ReturnType<typeof q>> | null, key: string): Row[] =>
      (res?.data.rows || []).map((r) => ({
        [key]: r.keys?.[0] || "", clicks: r.clicks ?? 0, impressions: r.impressions ?? 0,
        ctr: r.ctr ?? 0, position: Number((r.position ?? 0).toFixed(1)),
      }));
    const t = totals.data.rows?.[0];
    return {
      clicks: t?.clicks ?? 0, impressions: t?.impressions ?? 0, ctr: t?.ctr ?? 0, position: t?.position ?? 0,
      queries: map(queries, "query"), pages: map(pages, "page"), countries: map(countries, "country"),
      devices: map(devices, "device"), daily: map(daily, "date"),
    };
  } catch (e) {
    return errorOf(e, "Search Console fetch failed.");
  }
}

// ── Bing Webmaster ──────────────────────────────────────────────────────
function bingDate(v: unknown): string | null {
  const m = typeof v === "string" ? v.match(/\/Date\((\d+)/) : null;
  return m ? new Date(Number(m[1])).toISOString().slice(0, 10) : null;
}

async function fetchBing(range: RangeKey): Promise<SourceResult> {
  const apiKey = process.env.BING_API_KEY;
  if (!apiKey) return { error: "Bing API key not configured." };
  const b = rangeBounds(range);
  const url = (method: string) =>
    `https://ssl.bing.com/webmaster/api.svc/json/${method}?apikey=${apiKey}&siteUrl=${encodeURIComponent(SITE_URL)}`;
  try {
    const [trafficRes, queryRes, pageRes] = await Promise.all(
      ["GetRankAndTrafficStats", "GetQueryStats", "GetPageStats"].map((m) => fetch(url(m), { cache: "no-store" })),
    );
    if (!trafficRes.ok) return { error: `Bing API returned ${trafficRes.status}` };
    const traffic = await trafficRes.json();
    const daily = ((traffic.d || []) as { Date: string; Clicks: number; Impressions: number }[])
      .map((r) => ({ date: bingDate(r.Date) || "", clicks: r.Clicks || 0, impressions: r.Impressions || 0 }))
      .filter((r) => r.date >= b.startDate && r.date <= b.endDate)
      .sort((a, z) => a.date.localeCompare(z.date));
    // Query/page stats come in weekly buckets, so include the bucket that
    // overlaps the start of the range.
    const bucketFloor = new Date(new Date(b.startDate).getTime() - 6 * 86400000).toISOString().slice(0, 10);
    const aggregate = (rows: { Query: string; Date: string; Clicks: number; Impressions: number; AvgImpressionPosition?: number }[], key: string) => {
      const byKey = new Map<string, { clicks: number; impressions: number; posSum: number; n: number }>();
      for (const r of rows) {
        const d = bingDate(r.Date);
        if (d && (d < bucketFloor || d > b.endDate)) continue;
        const e = byKey.get(r.Query) || { clicks: 0, impressions: 0, posSum: 0, n: 0 };
        e.clicks += r.Clicks || 0;
        e.impressions += r.Impressions || 0;
        if (r.AvgImpressionPosition && r.AvgImpressionPosition > 0) { e.posSum += r.AvgImpressionPosition; e.n += 1; }
        byKey.set(r.Query, e);
      }
      return [...byKey.entries()]
        .map(([k, v]) => ({ [key]: k, clicks: v.clicks, impressions: v.impressions, position: v.n ? Number((v.posSum / v.n).toFixed(1)) : 0 }))
        .sort((a, z) => z.impressions - a.impressions)
        .slice(0, 30);
    };
    const queryData = queryRes.ok ? await queryRes.json() : { d: [] };
    const pageData = pageRes.ok ? await pageRes.json() : { d: [] };
    return {
      clicks: daily.reduce((s, r) => s + r.clicks, 0),
      impressions: daily.reduce((s, r) => s + r.impressions, 0),
      daily,
      queries: aggregate(queryData.d || [], "query"),
      pages: aggregate(pageData.d || [], "page"),
      note: "Bing reports with a 2 to 3 day delay, and queries/pages in weekly buckets.",
    };
  } catch (e) {
    return errorOf(e, "Bing fetch failed.");
  }
}

// ── Yandex Webmaster ────────────────────────────────────────────────────
async function fetchYandex(range: RangeKey): Promise<SourceResult> {
  const settings = await getAnalyticsSettings();
  const token = settings.yandexOauthToken;
  if (!token) return { error: "Yandex OAuth token not configured. Add it under Connections." };
  // Some hosting networks cannot reach api.webmaster.yandex.net at all; a
  // relay base URL (a small proxy on a network that can) is supported.
  const base = (settings.yandexRelayUrl || "https://api.webmaster.yandex.net").replace(/\/$/, "");
  const b = rangeBounds(range);
  const get = async (path: string) => {
    const res = await fetch(`${base}${path}`, {
      headers: { Authorization: `OAuth ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Yandex API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  };
  try {
    const user = await get("/v4/user");
    const uid = user.user_id;
    let hostId = settings.yandexHostId;
    if (!hostId) {
      const hosts = await get(`/v4/user/${uid}/hosts`);
      const match = (hosts.hosts || []).find((h: { host_id: string; verified?: boolean }) => h.host_id.includes(SITE_HOSTNAME));
      if (!match) return { error: `No Yandex Webmaster host found for ${SITE_HOSTNAME}.` };
      hostId = match.host_id as string;
    }
    const h = `/v4/user/${uid}/hosts/${encodeURIComponent(hostId!)}`;
    const dates = `date_from=${b.startDate}&date_to=${b.endDate}`;
    const [summary, popular, history] = await Promise.all([
      get(`${h}/summary`).catch(() => null),
      get(`${h}/search-queries/popular?order_by=TOTAL_SHOWS&query_indicator=TOTAL_SHOWS&query_indicator=TOTAL_CLICKS&query_indicator=AVG_SHOW_POSITION&${dates}&limit=30`).catch(() => null),
      get(`${h}/search-queries/all/history?query_indicator=TOTAL_SHOWS&query_indicator=TOTAL_CLICKS&${dates}`).catch(() => null),
    ]);
    const hist = history?.indicators || {};
    const shows = (hist.TOTAL_SHOWS || []) as { date: string; value: number }[];
    const clicks = (hist.TOTAL_CLICKS || []) as { date: string; value: number }[];
    return {
      impressions: shows.reduce((s, r) => s + (r.value || 0), 0),
      clicks: clicks.reduce((s, r) => s + (r.value || 0), 0),
      daily: shows.map((r, i) => ({ date: r.date.slice(0, 10), impressions: r.value || 0, clicks: clicks[i]?.value || 0 })),
      queries: ((popular?.queries || []) as { query_text: string; indicators: Record<string, number> }[]).map((q) => ({
        query: q.query_text,
        clicks: q.indicators?.TOTAL_CLICKS || 0,
        impressions: q.indicators?.TOTAL_SHOWS || 0,
        position: Number((q.indicators?.AVG_SHOW_POSITION || 0).toFixed(1)),
      })),
      sqi: summary?.sqi ?? null,
      searchablePages: summary?.searchable_pages_count ?? null,
      excludedPages: summary?.excluded_pages_count ?? null,
      siteProblems: summary?.site_problems ?? null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Yandex fetch failed.";
    if (/fetch failed|timeout|aborted|ECONN|ETIMEDOUT/i.test(msg)) {
      return { error: `Cannot reach the Yandex API from this server (${msg}). Set a relay URL under Connections.` };
    }
    return { error: msg };
  }
}

// ── Microsoft Clarity ───────────────────────────────────────────────────
const CLARITY_DAILY_CAP = 10; // Clarity's documented per-project daily limit
const CLARITY_CALLS_PER_REFRESH = 2;

async function clarityCallsToday(): Promise<number> {
  const r = await pool.query("SELECT calls FROM analytics_api_quota WHERE source = 'clarity' AND day = (now() AT TIME ZONE 'UTC')::date");
  return Number(r.rows[0]?.calls || 0);
}

async function bumpClarityQuota(n: number) {
  await pool.query(
    `INSERT INTO analytics_api_quota (source, day, calls) VALUES ('clarity', (now() AT TIME ZONE 'UTC')::date, $1)
     ON CONFLICT (source, day) DO UPDATE SET calls = analytics_api_quota.calls + $1`,
    [n],
  );
}

type ClarityMetric = { metricName: string; information: Record<string, string | number | null>[] };

async function fetchClarity(range: RangeKey): Promise<SourceResult> {
  const settings = await getAnalyticsSettings();
  const token = settings.clarityApiToken;
  if (!token) return { error: "Clarity API token not configured. Add it under Connections." };
  const used = await clarityCallsToday();
  if (used + CLARITY_CALLS_PER_REFRESH > CLARITY_DAILY_CAP) {
    return { error: `Clarity's daily limit is ${CLARITY_DAILY_CAP} API calls and ${used} were used today (UTC). Showing the last saved copy.` };
  }
  // The Clarity export API only covers the last 1 to 3 days.
  const numOfDays = range === "today" ? 1 : range === "yesterday" ? 2 : 3;
  const call = async (dimension?: string) => {
    const qs = new URLSearchParams({ numOfDays: String(numOfDays) });
    if (dimension) qs.set("dimension1", dimension);
    const res = await fetch(`https://www.clarity.ms/export-data/api/v1/project-live-insights?${qs}`, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Clarity API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as ClarityMetric[];
  };
  try {
    await bumpClarityQuota(CLARITY_CALLS_PER_REFRESH);
    const [overall, byUrl] = await Promise.all([call(), call("URL").catch(() => [] as ClarityMetric[])]);
    const metrics: Record<string, Record<string, string | number | null>> = {};
    for (const m of overall) metrics[m.metricName] = m.information?.[0] || {};
    const pages = new Map<string, Row>();
    for (const m of byUrl) {
      for (const info of m.information || []) {
        const url = String(info.Url || info.URL || "");
        if (!url) continue;
        const row = pages.get(url) || { url };
        const val = info.sessionsCount ?? info.totalSessionCount ?? info.averageScrollDepth ?? info.activeTime ?? info.subTotal;
        if (val !== undefined && val !== null) row[m.metricName] = Number(val) || 0;
        pages.set(url, row);
      }
    }
    return {
      days: numOfDays,
      metrics,
      pages: [...pages.values()].sort((a, z) => Number(z.Traffic || 0) - Number(a.Traffic || 0)).slice(0, 25),
      callsUsedToday: used + CLARITY_CALLS_PER_REFRESH,
      note: `Clarity's API only returns the last ${numOfDays === 1 ? "24 hours" : `${numOfDays} days`}. Recordings and heatmaps are in the Clarity dashboard.`,
    };
  } catch (e) {
    return errorOf(e, "Clarity fetch failed.");
  }
}

// ── Cache ───────────────────────────────────────────────────────────────
const FETCHERS: Record<ExternalSource, (r: RangeKey) => Promise<SourceResult>> = {
  ga4: fetchGA4, search_console: fetchSearchConsole, bing: fetchBing, yandex: fetchYandex, clarity: fetchClarity,
};

export type CachedSource = SourceResult & { fetchedAt?: string; stale?: boolean };

async function readCache(key: string): Promise<CachedSource | null> {
  const r = await pool.query("SELECT data, fetched_at FROM analytics_cache WHERE key = $1", [key]);
  if (!r.rows[0]) return null;
  return { ...(r.rows[0].data as SourceResult), fetchedAt: new Date(r.rows[0].fetched_at).toISOString() };
}

/** Last saved copy of every source for one range. No external calls. */
export async function getCachedSources(range: RangeKey): Promise<Record<ExternalSource, CachedSource>> {
  const entries = await Promise.all(
    EXTERNAL_SOURCES.map(async (s) => [s, (await readCache(`${s}:${range}`)) || { error: "Not refreshed yet for this range. Click Refresh." }] as const),
  );
  return Object.fromEntries(entries) as Record<ExternalSource, CachedSource>;
}

/** The only place that calls an external API. A failed refresh keeps the
 * previous good copy and returns it marked stale, with the error. */
export async function refreshSource(source: ExternalSource, range: RangeKey): Promise<CachedSource> {
  const key = `${source}:${range}`;
  const data = await FETCHERS[source](range);
  if (data.error) {
    const previous = await readCache(key);
    return previous ? { ...previous, stale: true, error: data.error } : data;
  }
  await pool.query(
    `INSERT INTO analytics_cache (key, data, fetched_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()`,
    [key, JSON.stringify(data)],
  );
  return { ...data, fetchedAt: new Date().toISOString() };
}

/** Console Overview tile: the last saved 28-day copies. */
export async function getCachedAnalytics() {
  const all = await getCachedSources("28d");
  return { ga4: all.ga4, searchConsole: all.search_console, bing: all.bing };
}
