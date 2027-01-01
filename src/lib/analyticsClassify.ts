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

// Chrome on Android reports a link opened from an app as
// "android-app://<package>/" instead of a web referrer. Packages by app.
const APP_PACKAGES: [RegExp, Channel, string][] = [
  [/^com\.google\.android\.googlequicksearchbox$/, "organic_search", "google-app"],
  [/^com\.google\.android\.gm$/, "email", "gmail"],
  [/^com\.google\.android\.youtube$/, "video", "youtube"],
  [/^com\.openai\.chatgpt$/, "ai_assistant", "chatgpt"],
  [/^com\.google\.android\.apps\.bard$/, "ai_assistant", "gemini"],
  [/^ai\.perplexity\./, "ai_assistant", "perplexity"],
  [/^com\.anthropic\.claude$/, "ai_assistant", "claude"],
  [/^com\.microsoft\.copilot$/, "ai_assistant", "copilot"],
  [/^com\.deepseek\./, "ai_assistant", "deepseek"],
  [/^com\.whatsapp(\.w4b)?$/, "organic_social", "whatsapp"],
  [/^org\.telegram\.|^org\.thunderdog\.challegram$/, "organic_social", "telegram"],
  [/^com\.instagram\./, "organic_social", "instagram"],
  [/^com\.facebook\.(katana|lite)$/, "organic_social", "facebook"],
  [/^com\.facebook\.orca$/, "organic_social", "messenger"],
  [/^com\.linkedin\./, "organic_social", "linkedin"],
  [/^com\.discord$/, "organic_social", "discord"],
  [/^com\.reddit\./, "organic_social", "reddit"],
  [/^com\.twitter\.android$/, "organic_social", "x"],
  [/^com\.pinterest$/, "organic_social", "pinterest"],
  [/^com\.zhiliaoapp\.musically$|^com\.ss\.android\.ugc\./, "organic_social", "tiktok"],
  [/^com\.snapchat\.android$/, "organic_social", "snapchat"],
  [/^jp\.naver\.line\./, "organic_social", "line"],
];

function matchPackage(pkg: string): { channel: Channel; source: string } {
  for (const [re, channel, source] of APP_PACKAGES) if (re.test(pkg)) return { channel, source };
  return { channel: "referral", source: pkg };
}

// In-app browsers name their app in the user agent. A link opened inside
// one usually arrives with no referrer, so this is the only clue left.
const UA_APPS: [RegExp, string][] = [
  [/Instagram/, "Instagram"],
  [/MessengerForiOS|FB_IAB\/MESSENGER|Orca-Android/, "Messenger"],
  [/FBAN|FBAV|FB_IAB|FBIOS/, "Facebook"],
  [/LinkedInApp/, "LinkedIn"],
  [/Snapchat/, "Snapchat"],
  [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"],
  [/Pinterest/, "Pinterest"],
  [/\bLine\//, "LINE"],
  [/Telegram/i, "Telegram"],
  [/Discord/, "Discord"],
  [/Reddit/, "Reddit"],
  [/Twitter/, "X"],
  [/GSA\//, "Google app"],
  [/com\.google\.ios\.youtube|YouTube/, "YouTube"],
];

// Where a session with no referrer and no UTM goes when its app is known.
const APP_CHANNELS: Record<string, [Channel, string]> = {
  Instagram: ["organic_social", "instagram"], Messenger: ["organic_social", "messenger"], Facebook: ["organic_social", "facebook"],
  LinkedIn: ["organic_social", "linkedin"], Snapchat: ["organic_social", "snapchat"], TikTok: ["organic_social", "tiktok"],
  Pinterest: ["organic_social", "pinterest"], LINE: ["organic_social", "line"], Telegram: ["organic_social", "telegram"],
  Discord: ["organic_social", "discord"], Reddit: ["organic_social", "reddit"], X: ["organic_social", "x"],
  "Google app": ["organic_search", "google-app"], YouTube: ["video", "youtube"],
};

/** The app a page was opened in, from the user agent, or from the package
 * name an Android WebView sends in X-Requested-With. Null for a normal
 * browser. Generic labels when only "inside some app" is knowable. */
export function detectApp(ua: string | null | undefined, requestedWith?: string | null): string | null {
  const s = ua || "";
  for (const [re, name] of UA_APPS) if (re.test(s)) return name;
  const pkg = requestedWith?.trim().toLowerCase();
  if (pkg && /^[a-z][\w]*(\.[\w]+)+$/.test(pkg) && pkg !== "com.android.chrome" && pkg !== "com.android.browser") {
    const m = matchPackage(pkg);
    const named = Object.entries(APP_CHANNELS).find(([, [, src]]) => src === m.source)?.[0];
    return named || pkg.slice(0, 80);
  }
  if (/; wv\)/.test(s)) return "Android app (unnamed)";
  if (/iphone|ipad|ipod/i.test(s) && /applewebkit/i.test(s) && !/safari/i.test(s)) return "iOS app (unnamed)";
  return null;
}

const SENSITIVE_PARAM = /token|key|secret|pass|auth|code|otp|sig|session|email|mail|phone|jwt/i;

/** The landing link's query string without anything that could carry a
 * credential or personal data: at most 10 params, values capped. Kept so a
 * "direct" visit still shows clues like ?si= (shared from the YouTube app)
 * or ?igsh= (shared from Instagram). */
export function safeQuery(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
  } catch {
    return null;
  }
  const kept: string[] = [];
  for (const [k, v] of params) {
    if (kept.length >= 10) break;
    if (!k || k.length > 40 || SENSITIVE_PARAM.test(k) || /@/.test(v)) continue;
    kept.push(`${encodeURIComponent(k)}=${encodeURIComponent(v.slice(0, 100))}`);
  }
  return kept.length ? kept.join("&").slice(0, 1000) : null;
}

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
  app?: string | null; // from detectApp, used only when nothing better exists
  params?: URLSearchParams | null; // the landing query, for share markers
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
    if (med === "social" || med === "share") return { channel: "organic_social", source: src, referrerHost };
    return { channel: "referral", source: src, referrerHost };
  }

  if (input.referrer?.startsWith("android-app://") && referrerHost) {
    const m = matchPackage(referrerHost);
    return { channel: m.channel, source: m.source, referrerHost };
  }

  if (!referrerHost) {
    if (click === "fbclid") return { channel: "organic_social", source: "facebook", referrerHost };
    const p = input.params;
    if (p?.get("igsh") || p?.get("igshid")) return { channel: "organic_social", source: "instagram", referrerHost };
    const ref = p?.get("ref") || p?.get("via");
    if (ref && /^[\w.-]{2,60}$/.test(ref)) return classifyChannel({ ...input, params: null, utmSource: ref });
    const app = input.app ? APP_CHANNELS[input.app] : undefined;
    if (app) return { channel: app[0], source: app[1], referrerHost };
    return { channel: "direct", source: null, referrerHost };
  }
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

/** Answers to the one-tap "How did you find this page?" question shown to
 * new visitors whose source is unknown. The key is stored; "other" may
 * carry up to 80 characters of the visitor's own words. */
export const FOUND_VIA_OPTIONS = [
  ["google", "Google search"],
  ["youtube", "YouTube"],
  ["ai_chat", "ChatGPT, Gemini or another AI"],
  ["whatsapp_telegram", "WhatsApp or Telegram group"],
  ["discord", "Discord community"],
  ["instagram_facebook", "Instagram or Facebook"],
  ["friend", "Someone sent me the link"],
  ["other", "Somewhere else"],
] as const;
export type FoundVia = (typeof FOUND_VIA_OPTIONS)[number][0];
export const FOUND_VIA_LABELS = Object.fromEntries(FOUND_VIA_OPTIONS) as Record<FoundVia, string>;

/** Normalises a submitted answer to "key" or "other:<text>", or null. */
export function parseFoundVia(key: unknown, text: unknown): string | null {
  if (typeof key !== "string" || !(key in FOUND_VIA_LABELS)) return null;
  if (key !== "other") return key;
  const t = typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  return t ? `other:${t}` : "other";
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
