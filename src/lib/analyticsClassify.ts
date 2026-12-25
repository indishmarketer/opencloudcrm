// Pure classification helpers for first-party analytics: traffic channel,
// user agent, bot detection. No I/O so they are unit tested directly.

export const CHANNELS = [
  "direct", "organic_search", "paid_search", "organic_social", "paid_social",
  "email", "ai_assistant", "video", "referral", "internal",
] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  direct: "Direct",
  organic_search: "Organic search",
  paid_search: "Paid search",
  organic_social: "Social",
  paid_social: "Paid social",
  email: "Email",
  ai_assistant: "AI assistants",
  video: "YouTube / video",
  referral: "Referral",
  internal: "Internal",
};

const SEARCH_HOSTS: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)yandex\./, "yandex"],
  [/(^|\.)ya\.ru$/, "yandex"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)search\.yahoo\.com$|(^|\.)yahoo\.com$/, "yahoo"],
  [/(^|\.)baidu\.com$/, "baidu"],
  [/(^|\.)ecosia\.org$/, "ecosia"],
  [/(^|\.)search\.brave\.com$/, "brave"],
  [/(^|\.)naver\.com$/, "naver"],
];

const AI_HOSTS: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/(^|\.)claude\.ai$/, "claude"],
  [/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$/, "gemini"],
  [/(^|\.)copilot\.microsoft\.com$/, "copilot"],
  [/(^|\.)chat\.deepseek\.com$/, "deepseek"],
  [/(^|\.)you\.com$/, "you"],
  [/(^|\.)phind\.com$/, "phind"],
  [/(^|\.)meta\.ai$/, "meta-ai"],
  [/(^|\.)grok\.com$/, "grok"],
];

const SOCIAL_HOSTS: [RegExp, string][] = [
  [/(^|\.)facebook\.com$|(^|\.)fb\.me$|^l\.facebook\.com$|^lm\.facebook\.com$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "linkedin"],
  [/(^|\.)twitter\.com$|^t\.co$|(^|\.)x\.com$/, "x"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)pinterest\./, "pinterest"],
  [/(^|\.)quora\.com$/, "quora"],
  [/(^|\.)threads\.net$|(^|\.)threads\.com$/, "threads"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)news\.ycombinator\.com$/, "hackernews"],
  [/(^|\.)producthunt\.com$/, "producthunt"],
  [/(^|\.)medium\.com$/, "medium"],
  [/(^|\.)whatsapp\.com$|^wa\.me$/, "whatsapp"],
  [/(^|\.)t\.me$|(^|\.)telegram\.org$/, "telegram"],
  [/(^|\.)discord\.com$/, "discord"],
];

const VIDEO_HOSTS: [RegExp, string][] = [
  [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"],
  [/(^|\.)vimeo\.com$/, "vimeo"],
];

const EMAIL_HOSTS = /(^|\.)mail\.google\.com$|(^|\.)outlook\.(live|office)\.com$|(^|\.)mail\.yahoo\.com$|(^|\.)mail\.proton\.me$/;

function matchHost(host: string, table: [RegExp, string][]): string | null {
  for (const [re, name] of table) if (re.test(host)) return name;
  return null;
}

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export type ChannelInput = {
  referrer?: string | null;
  siteHost?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  clickId?: string | null; // "gclid" | "msclkid" | "fbclid" | ...
};

export type ChannelResult = { channel: Channel; source: string | null; referrerHost: string | null };

/** GA4-style default channel grouping, plus a dedicated AI-assistant bucket
 * (ChatGPT, Perplexity, ...) because that traffic is growing and GA4 lumps
 * it into "Referral". UTM tags win over the referrer when present. */
export function classifyChannel(input: ChannelInput): ChannelResult {
  const referrerHost = hostOf(input.referrer);
  const siteHost = input.siteHost?.toLowerCase().replace(/^www\./, "") || null;
  const src = input.utmSource?.trim().toLowerCase() || null;
  const med = input.utmMedium?.trim().toLowerCase() || null;
  const click = input.clickId?.toLowerCase() || null;

  const paidMedium = med ? /^(cpc|ppc|paid|paidsearch|paid_search|cpm|cpv|display|retargeting|paid_social|paidsocial|ads?)$/.test(med) : false;
  const searchFromSrc = src ? matchHost(src, SEARCH_HOSTS) || (/^(google|bing|yandex|duckduckgo|yahoo|baidu)$/.test(src) ? src : null) : null;
  const socialFromSrc = src ? matchHost(src, SOCIAL_HOSTS) || (/^(facebook|fb|instagram|ig|linkedin|twitter|x|reddit|pinterest|tiktok|threads|whatsapp|telegram|quora)$/.test(src) ? src : null) : null;

  if (click === "gclid" || click === "msclkid" || (paidMedium && searchFromSrc)) {
    return { channel: "paid_search", source: searchFromSrc || (click === "msclkid" ? "bing" : "google"), referrerHost };
  }
  if (click === "fbclid" && paidMedium) return { channel: "paid_social", source: "facebook", referrerHost };
  if (paidMedium && socialFromSrc) return { channel: "paid_social", source: socialFromSrc, referrerHost };
  if (med === "email" || med === "newsletter" || src === "newsletter" || src === "email") {
    return { channel: "email", source: src || "email", referrerHost };
  }
  if (src) {
    if (matchHost(src, AI_HOSTS) || /^(chatgpt|openai|perplexity|claude|gemini|copilot)$/.test(src)) return { channel: "ai_assistant", source: src, referrerHost };
    if (/^(youtube|yt|vimeo)$/.test(src) || matchHost(src, VIDEO_HOSTS)) return { channel: "video", source: src, referrerHost };
    if (socialFromSrc) return { channel: "organic_social", source: socialFromSrc, referrerHost };
    if (searchFromSrc) return { channel: "organic_search", source: searchFromSrc, referrerHost };
    if (med === "social") return { channel: "organic_social", source: src, referrerHost };
    return { channel: "referral", source: src, referrerHost };
  }

  if (!referrerHost) return { channel: click === "fbclid" ? "organic_social" : "direct", source: click === "fbclid" ? "facebook" : null, referrerHost };
  if (siteHost && (referrerHost === siteHost || referrerHost.endsWith(`.${siteHost}`))) return { channel: "internal", source: null, referrerHost };

  const ai = matchHost(referrerHost, AI_HOSTS);
  if (ai) return { channel: "ai_assistant", source: ai, referrerHost };
  const search = matchHost(referrerHost, SEARCH_HOSTS);
  if (search) return { channel: "organic_search", source: search, referrerHost };
  const video = matchHost(referrerHost, VIDEO_HOSTS);
  if (video) return { channel: "video", source: video, referrerHost };
  const social = matchHost(referrerHost, SOCIAL_HOSTS);
  if (social) return { channel: "organic_social", source: social, referrerHost };
  if (EMAIL_HOSTS.test(referrerHost)) return { channel: "email", source: referrerHost, referrerHost };
  return { channel: "referral", source: referrerHost, referrerHost };
}

const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|quora link|whatsapp|telegrambot|discordbot|bingpreview|python-requests|curl\/|wget|go-http|axios|node-fetch|phantomjs|puppeteer|playwright|selenium|chrome-lighthouse|gtmetrix|pingdom|uptime|monitor|scan|httpclient|okhttp|java\//i;

// Every real browser names a known engine (Chrome, Safari, Firefox, Gecko,
// Edge, Opera). A JavaScript-running crawler with a made-up identity does
// not: on 25 Dec 2026 one sent ~150 one-second "visits" from Germany.
const REAL_ENGINE = /chrome|crios|safari|firefox|fxios|gecko|edg\/|opr\//i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || ua.length < 20) return true;
  if (!REAL_ENGINE.test(ua)) return true;
  return BOT_UA.test(ua);
}

export type ParsedUA = { device: "mobile" | "tablet" | "desktop"; browser: string; os: string };

export function parseUserAgent(ua: string | null | undefined): ParsedUA {
  const s = ua || "";
  const tablet = /ipad|tablet|(android(?!.*mobile))|kindle|silk/i.test(s);
  const mobile = !tablet && /mobi|iphone|ipod|android.*mobile|windows phone/i.test(s);
  let browser = "Other";
  if (/edg\//i.test(s)) browser = "Edge";
  else if (/opr\/|opera/i.test(s)) browser = "Opera";
  else if (/samsungbrowser/i.test(s)) browser = "Samsung Internet";
  else if (/yabrowser/i.test(s)) browser = "Yandex";
  else if (/firefox|fxios/i.test(s)) browser = "Firefox";
  else if (/chrome|crios/i.test(s)) browser = "Chrome";
  else if (/safari/i.test(s)) browser = "Safari";
  else if (/applewebkit/i.test(s) && /iphone|ipad|ipod/i.test(s)) browser = "In-app browser";
  let os = "Other";
  if (/iphone|ipad|ipod/i.test(s)) os = "iOS";
  else if (/android/i.test(s)) os = "Android";
  else if (/windows/i.test(s)) os = "Windows";
  else if (/mac os x|macintosh/i.test(s)) os = "macOS";
  else if (/cros/i.test(s)) os = "ChromeOS";
  else if (/linux/i.test(s)) os = "Linux";
  return { device: tablet ? "tablet" : mobile ? "mobile" : "desktop", browser, os };
}

/** Strips query strings except UTM-free paths, and caps length, so paths
 * group cleanly in reports and never carry tokens or emails. */
export function cleanPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  let p = String(raw);
  try {
    if (/^https?:\/\//i.test(p)) p = new URL(p).pathname;
  } catch {
    // keep as is
  }
  p = p.split("?")[0].split("#")[0] || "/";
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p.slice(0, 300);
}

export const RANGE_KEYS = ["today", "yesterday", "7d", "28d", "90d"] as const;
export type PresetRange = (typeof RANGE_KEYS)[number];
/** A preset, or a custom span written "c:YYYY-MM-DD:YYYY-MM-DD" (IST days,
 * both ends inclusive). One string keeps URLs, caches and saved AI
 * summaries keyed the same way for presets and custom periods. */
export type RangeKey = PresetRange | `c:${string}`;
export const RANGE_LABELS: Record<PresetRange, string> = {
  today: "Today", yesterday: "Yesterday", "7d": "Last 7 days", "28d": "Last 28 days", "90d": "Last 90 days",
};
const CUSTOM_RE = /^c:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/;
const MAX_CUSTOM_DAYS = 400;

const IST_OFFSET_MS = 330 * 60 * 1000;

function istMidnightUtc(now: Date, daysBack: number): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const midnightIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - daysBack);
  return new Date(midnightIst - IST_OFFSET_MS);
}

/** Midnight IST at the start of a YYYY-MM-DD day, as a UTC instant. */
function istDayStart(ymd: string): Date {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) - IST_OFFSET_MS);
}

const ymdOf = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

export function customRange(from: string, to: string): RangeKey {
  return `c:${from}:${to}`;
}

export function parseCustomRange(range: string): { from: string; to: string } | null {
  const m = CUSTOM_RE.exec(range);
  if (!m) return null;
  const [, from, to] = m;
  const f = istDayStart(from), t = istDayStart(to);
  if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime()) || ymdOf(f) !== from || ymdOf(t) !== to) return null;
  if (t < f || (t.getTime() - f.getTime()) / 86400000 + 1 > MAX_CUSTOM_DAYS) return null;
  return { from, to };
}

export function isRangeKey(v: unknown): v is RangeKey {
  if (typeof v !== "string") return false;
  return (RANGE_KEYS as readonly string[]).includes(v) || parseCustomRange(v) !== null;
}

export function rangeLabel(range: RangeKey): string {
  const c = parseCustomRange(range);
  if (!c) return RANGE_LABELS[range as PresetRange];
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return c.from === c.to ? fmt(c.from) : `${fmt(c.from)} to ${fmt(c.to)}`;
}

/** Date bounds for a range, using IST calendar days (the owner's timezone).
 * "7d" means the last 7 full days including today. Also returns the
 * equally long previous period, for "vs previous" comparisons, and the
 * YYYY-MM-DD dates external APIs want. */
export function rangeBounds(range: RangeKey, now = new Date()) {
  const custom = parseCustomRange(range);
  let days: number, start: Date, end: Date, endDate: string;
  if (custom) {
    start = istDayStart(custom.from);
    const dayAfter = new Date(istDayStart(custom.to).getTime() + 86400000);
    end = dayAfter < now ? dayAfter : now;
    days = Math.round((dayAfter.getTime() - start.getTime()) / 86400000);
    endDate = custom.to;
  } else if (range === "yesterday") {
    days = 1;
    start = istMidnightUtc(now, 1);
    end = istMidnightUtc(now, 0);
    endDate = ymdOf(new Date(end.getTime() - 1));
  } else {
    days = range === "today" ? 1 : Number(range.replace("d", ""));
    start = istMidnightUtc(now, days - 1);
    end = now;
    endDate = ymdOf(now);
  }
  const prevStart = new Date(start.getTime() - days * 86400000);
  return { days, start, end, prevStart, prevEnd: start, startDate: ymdOf(start), endDate };
}
