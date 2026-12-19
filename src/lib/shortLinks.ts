import { pool } from "@/lib/db";
import { BUILT_IN_PATHS } from "@/lib/defaultPages";
import { countryName } from "@/lib/countries";

/** The link shortener's data layer plus the pure helpers (slug
 * normalization, the reserved-slug guard, and referrer->platform
 * classification) that both the console and the /api/v1 + MCP surface
 * share. Server-only -- it touches the pg pool, so never import it from a
 * client component (the console UI talks to /api/console/links instead). */

export type ShortLink = {
  id: number;
  slug: string;
  destination_url: string;
  label: string;
  active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ShortLinkWithStats = ShortLink & {
  total_clicks: number;
  clicks_28d: number;
  conversions: number;
  last_clicked_at: string | null;
};

/** Top-level path segments that are real routes, built-in pages, metadata
 * files or public assets. A short link resolves in src/proxy.ts *before*
 * filesystem routing, so a slug matching any of these would shadow the real
 * thing -- creation is refused for every name here. Keep in sync when a new
 * top-level route or public/ entry is added (the proxy only ever acts on
 * slugs that already passed this guard, so a stale entry can only let a bad
 * slug through at creation, never break an existing route silently). */
const RESERVED_SLUGS = new Set<string>([
  // Real app routes (src/app/*)
  "account", "api", "apply-to-write", "author", "blog", "book", "console",
  "contact", "courses", "f", "fonts", "forgot-password", "guides", "login",
  "new-newsletter", "newsletter", "oauth", "preview", "privacy-policy",
  "refund-policy", "reset-password", "reviews", "signup", "terms", "tools",
  "unsubscribe", "verify-email", "verify", "servers",
  // Metadata routes and icons
  "robots.txt", "sitemap.xml", "llms.txt", "favicon.ico", "icon",
  "apple-icon", "manifest.json", "default-favicon.png",
  // public/ entries and Next internals
  "badges", "images", "pcm-worklet.js", "_next", ".well-known",
  "console-search-excluded-routes.json",
  // next.config.ts redirect sources
  "free-tools", "contact-us", "privacy", "terms-conditions",
  "affiliate-disclaimer", "tag", "resources",
  // Built-in pages (/about, /home-style roots)
  "about", "home",
]);

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** Lowercase, trim, drop a leading slash and surrounding whitespace. Does
 * not validate -- call isValidSlug / isReservedSlug after. */
export function normalizeSlug(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

/** A usable short-link slug: a single path segment of [a-z0-9-], no leading
 * or trailing dash, 1-64 chars. Single segment only (no "/"), so it only
 * ever occupies one root address. */
export function isValidSlug(slug: string): boolean {
  return slug.length >= 1 && slug.length <= 64 && SLUG_RE.test(slug);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug) || BUILT_IN_PATHS.has(`/${slug}`);
}

/** A published custom page already lives at /slug -- refuse the collision
 * so the short link can never hide a real page. */
export async function slugCollidesWithPage(slug: string): Promise<boolean> {
  const result = await pool.query(
    "SELECT 1 FROM site_pages WHERE kind = 'page' AND lower(path) = $1 LIMIT 1",
    [`/${slug}`],
  );
  return (result.rowCount ?? 0) > 0;
}

/** Validate and canonicalize a destination URL. Only http(s) is allowed
 * (no javascript:, mailto:, data:, etc.), and it must parse. Returns the
 * canonical string, or null if unusable. */
export function normalizeDestination(raw: unknown): string | null {
  let value = String(raw ?? "").trim();
  if (!value) return null;
  // An explicit URI scheme (mailto:, javascript:, data:, ...) must be http
  // or https. A real scheme has no dot, which distinguishes it from a
  // scheme-less "example.com:8080" host:port.
  const schemeMatch = value.match(/^([a-z][a-z0-9+.-]*):/i);
  if (schemeMatch && !schemeMatch[1].includes(".")) {
    if (!/^https?$/i.test(schemeMatch[1])) return null;
  } else if (!/^https?:\/\//i.test(value)) {
    value = `https://${value}`;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const PLATFORMS: { label: string; hosts: RegExp }[] = [
  { label: "YouTube", hosts: /(^|\.)(youtube\.com|youtu\.be)$/i },
  { label: "Instagram", hosts: /(^|\.)instagram\.com$/i },
  { label: "Facebook", hosts: /(^|\.)(facebook\.com|fb\.com|m\.facebook\.com)$/i },
  { label: "X (Twitter)", hosts: /(^|\.)(twitter\.com|x\.com|t\.co)$/i },
  { label: "LinkedIn", hosts: /(^|\.)(linkedin\.com|lnkd\.in)$/i },
  { label: "Medium", hosts: /(^|\.)medium\.com$/i },
  { label: "Telegram", hosts: /(^|\.)(t\.me|telegram\.org|telegram\.me)$/i },
  { label: "WhatsApp", hosts: /(^|\.)(whatsapp\.com|wa\.me)$/i },
  { label: "Reddit", hosts: /(^|\.)reddit\.com$/i },
  { label: "Pinterest", hosts: /(^|\.)pinterest\.(com|[a-z.]+)$/i },
  { label: "TikTok", hosts: /(^|\.)tiktok\.com$/i },
  { label: "Google", hosts: /(^|\.)google\.([a-z.]+)$/i },
  { label: "Bing", hosts: /(^|\.)bing\.com$/i },
  { label: "DuckDuckGo", hosts: /(^|\.)duckduckgo\.com$/i },
];

/** Classify a Referer into a human platform label for the source breakdown.
 * Empty referer (direct open, most app in-app browsers strip it) -> Direct.
 * A referer from our own site -> Internal. Anything unrecognized -> its bare
 * hostname, so new sources still show up named instead of as "Other". */
export function classifySource(referrer: string | null | undefined, ownHost?: string | null): string {
  if (!referrer) return "Direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "Direct";
  }
  if (ownHost && (host === ownHost.toLowerCase() || host === `www.${ownHost.toLowerCase()}`)) {
    return "Internal";
  }
  for (const platform of PLATFORMS) {
    if (platform.hosts.test(host)) return platform.label;
  }
  return host.replace(/^www\./, "");
}

// Link-preview unfurlers, crawlers and datacenter HTTP clients fetch a
// short link the moment it is pasted or saved on a platform (Medium, Slack,
// WhatsApp, X, security scanners...). They hit from US datacenters with no
// referrer, which is exactly the phantom "United States / Direct" click the
// owner saw. These are not human clicks and must not be counted.
// Matches a known non-human user agent. `^google` catches Google's bare
// "Google" / "Google-Safety" / "GoogleOther" scanners (the US-datacenter
// clicks that fire when a link is posted on YouTube) without touching real
// browsers, whose UA never starts with "Google". Cobrowsing/prerender/etc.
// are link-preview renderers seen in the wild.
const BOT_UA = /bot|crawl|spider|slurp|^google|google-safety|google favicon|feedfetcher|mediapartners|adsbot|apis-google|read-aloud|facebookexternalhit|facebot|embedly|quora ?link ?preview|pinterest|redditbot|slackbot|slack-imgproxy|telegrambot|whatsapp|discord|twitterbot|linkedinbot|skypeuripreview|vkshare|w3c_validator|applebot|bingbot|yandex|baidu|duckduckbot|petalbot|ahrefs|semrush|mj12|dotbot|bitlybot|cobrowsing|cobrowse|prerender|chrome-lighthouse|chatgpt|gptbot|oai-searchbot|claudebot|anthropic|ccbot|amazonbot|bytespider|perplexity|curl|wget|python-requests|python-urllib|libwww-perl|go-http-client|node-fetch|axios|okhttp|java\/|headlesschrome|phantomjs|puppeteer|playwright|lighthouse|monitor|uptime|pingdom|statuscake|site24x7|preview/i;

/** True for a request we should NOT count as a human click. An empty user
 * agent is treated as a bot too: a real browser always sends one, so a blank
 * UA is a script or datacenter fetch. */
export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || !ua.trim()) return true;
  return BOT_UA.test(ua);
}

/** Prefetches, link previews and non-navigation fetches are not human clicks
 * even with a browser user agent (unfurlers often use fetch() or a headless
 * browser). Only headers that are PRESENT and contradict a real top-level
 * navigation count against the request; absent headers (older or simple
 * browsers) are allowed, so real clicks are never dropped. */
export function isNonHumanRequest(h: {
  purpose?: string | null;
  secPurpose?: string | null;
  xPurpose?: string | null;
  xMoz?: string | null;
  secFetchMode?: string | null;
  secFetchDest?: string | null;
}): boolean {
  if ([h.purpose, h.secPurpose, h.xPurpose, h.xMoz].some((v) => v && /prefetch|preview|prerender/i.test(v))) return true;
  if (h.secFetchMode && h.secFetchMode.toLowerCase() !== "navigate") return true;
  if (h.secFetchDest && h.secFetchDest.toLowerCase() !== "document") return true;
  return false;
}

/** An explicit source tag the owner put on the short link when sharing it
 * (e.g. /higgsfield?s=medium). This is the only reliable source signal,
 * since most platforms strip the referrer. Kept to a short, safe label. */
export function cleanSourceTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().replace(/[^\w .-]/g, "").slice(0, 40).trim();
  return v || null;
}

export type LinkInput = { slug?: unknown; destination_url?: unknown; label?: unknown; active?: unknown };

export type LinkValidationError = { field: "slug" | "destination_url"; message: string };

/** Full validation for a create/update, including the async page-collision
 * check. `existingId` skips the uniqueness/collision check against the link
 * being edited. Returns the clean values or the first error. */
export async function validateLinkInput(
  input: LinkInput,
  existingId?: number,
): Promise<{ ok: true; slug: string; destination_url: string } | { ok: false; error: LinkValidationError }> {
  const slug = normalizeSlug(input.slug);
  if (!slug) return { ok: false, error: { field: "slug", message: "Enter a short link slug (the part after the slash)." } };
  if (!isValidSlug(slug)) {
    return { ok: false, error: { field: "slug", message: "Use only lowercase letters, numbers and hyphens (1-64 characters, no leading or trailing hyphen)." } };
  }
  if (isReservedSlug(slug)) {
    return { ok: false, error: { field: "slug", message: `"/${slug}" is a reserved address on this site and can't be used as a short link.` } };
  }

  const destination_url = normalizeDestination(input.destination_url);
  if (!destination_url) {
    return { ok: false, error: { field: "destination_url", message: "Enter a valid destination URL (http or https)." } };
  }

  const dupe = await pool.query(
    "SELECT id FROM short_links WHERE lower(slug) = $1" + (existingId ? " AND id <> $2" : ""),
    existingId ? [slug, existingId] : [slug],
  );
  if ((dupe.rowCount ?? 0) > 0) {
    return { ok: false, error: { field: "slug", message: `A short link already uses "/${slug}".` } };
  }
  if (await slugCollidesWithPage(slug)) {
    return { ok: false, error: { field: "slug", message: `A published page already lives at "/${slug}".` } };
  }

  return { ok: true, slug, destination_url };
}

export async function listLinksWithStats(): Promise<ShortLinkWithStats[]> {
  const result = await pool.query<ShortLinkWithStats>(
    `SELECT l.*,
            COALESCE(c.total_clicks, 0)::int AS total_clicks,
            COALESCE(c.clicks_28d, 0)::int AS clicks_28d,
            c.last_clicked_at,
            COALESCE(v.conversions, 0)::int AS conversions
       FROM short_links l
       LEFT JOIN (
         SELECT link_id,
                count(*) AS total_clicks,
                count(*) FILTER (WHERE clicked_at >= now() - interval '28 days') AS clicks_28d,
                max(clicked_at) AS last_clicked_at
           FROM short_link_clicks GROUP BY link_id
       ) c ON c.link_id = l.id
       LEFT JOIN (
         SELECT link_id, count(*) AS conversions FROM short_link_conversions GROUP BY link_id
       ) v ON v.link_id = l.id
      ORDER BY l.created_at DESC`,
  );
  return result.rows;
}

export async function getLinkById(id: number): Promise<ShortLink | null> {
  const result = await pool.query<ShortLink>("SELECT * FROM short_links WHERE id = $1", [id]);
  return result.rows[0] ?? null;
}

/** The authoritative live lookup used by the public redirect route. Active
 * links only -- a deactivated slug stops redirecting immediately. */
export async function getActiveLinkBySlug(slug: string): Promise<ShortLink | null> {
  const result = await pool.query<ShortLink>(
    "SELECT * FROM short_links WHERE lower(slug) = lower($1) AND active LIMIT 1",
    [slug],
  );
  return result.rows[0] ?? null;
}

export async function listActiveSlugs(): Promise<string[]> {
  const result = await pool.query<{ slug: string }>("SELECT slug FROM short_links WHERE active");
  return result.rows.map((r) => r.slug.toLowerCase());
}

export async function createLink(values: { slug: string; destination_url: string; label?: string; active?: boolean }, actor: string | null): Promise<ShortLink> {
  const result = await pool.query<ShortLink>(
    `INSERT INTO short_links (slug, destination_url, label, active, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [values.slug, values.destination_url, values.label ?? "", values.active ?? true, actor],
  );
  return result.rows[0];
}

export async function updateLink(
  id: number,
  values: { slug: string; destination_url: string; label?: string; active?: boolean },
): Promise<ShortLink | null> {
  const result = await pool.query<ShortLink>(
    `UPDATE short_links
        SET slug = $2, destination_url = $3, label = $4, active = $5, updated_at = now()
      WHERE id = $1 RETURNING *`,
    [id, values.slug, values.destination_url, values.label ?? "", values.active ?? true],
  );
  return result.rows[0] ?? null;
}

export async function deleteLink(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM short_links WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}

/** Record one click. Best-effort: the public route wraps this so a logging
 * failure never blocks the redirect. */
export async function recordClick(linkId: number, data: { country: string | null; source: string | null; referrer: string | null; userAgent: string | null }): Promise<void> {
  await pool.query(
    `INSERT INTO short_link_clicks (link_id, country, source, referrer, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [linkId, data.country, data.source, data.referrer, data.userAgent],
  );
}

export type LinkAnalytics = {
  total_clicks: number;
  clicks_28d: number;
  by_country: { code: string; country: string; clicks: number }[];
  by_source: { source: string; clicks: number }[];
  by_day: { day: string; clicks: number }[];
  conversions: { id: number; amount: string | null; currency: string; note: string; occurred_at: string; created_by: string | null }[];
};

/** The per-link dashboard: a 28-day window for clicks, broken down by
 * country, source and day, plus the full manual conversion log. */
export async function getLinkAnalytics(linkId: number): Promise<LinkAnalytics> {
  const [totals, byCountry, bySource, byDay, conversions] = await Promise.all([
    pool.query<{ total_clicks: string; clicks_28d: string }>(
      `SELECT count(*) AS total_clicks,
              count(*) FILTER (WHERE clicked_at >= now() - interval '28 days') AS clicks_28d
         FROM short_link_clicks WHERE link_id = $1`,
      [linkId],
    ),
    pool.query<{ country: string | null; clicks: string }>(
      `SELECT country, count(*) AS clicks FROM short_link_clicks
        WHERE link_id = $1 AND clicked_at >= now() - interval '28 days'
        GROUP BY country ORDER BY clicks DESC LIMIT 50`,
      [linkId],
    ),
    pool.query<{ source: string | null; clicks: string }>(
      `SELECT source, count(*) AS clicks FROM short_link_clicks
        WHERE link_id = $1 AND clicked_at >= now() - interval '28 days'
        GROUP BY source ORDER BY clicks DESC LIMIT 50`,
      [linkId],
    ),
    pool.query<{ day: string; clicks: string }>(
      `SELECT to_char(date_trunc('day', clicked_at), 'YYYY-MM-DD') AS day, count(*) AS clicks
         FROM short_link_clicks
        WHERE link_id = $1 AND clicked_at >= now() - interval '28 days'
        GROUP BY 1 ORDER BY 1`,
      [linkId],
    ),
    pool.query<{ id: number; amount: string | null; currency: string; note: string; occurred_at: string; created_by: string | null }>(
      `SELECT id, amount, currency, note, occurred_at, created_by
         FROM short_link_conversions WHERE link_id = $1 ORDER BY occurred_at DESC`,
      [linkId],
    ),
  ]);

  return {
    total_clicks: Number(totals.rows[0]?.total_clicks ?? 0),
    clicks_28d: Number(totals.rows[0]?.clicks_28d ?? 0),
    by_country: byCountry.rows.map((r) => ({ code: r.country || "", country: countryName(r.country) || "Unknown", clicks: Number(r.clicks) })),
    by_source: bySource.rows.map((r) => ({ source: r.source || "Direct", clicks: Number(r.clicks) })),
    by_day: byDay.rows.map((r) => ({ day: r.day, clicks: Number(r.clicks) })),
    conversions: conversions.rows,
  };
}

export type GlobalAnalytics = {
  total_clicks: number;
  clicks_28d: number;
  by_country: { code: string; country: string; clicks: number }[];
  by_source: { source: string; clicks: number }[];
  top_links: { id: number; slug: string; label: string; clicks_28d: number; total_clicks: number }[];
};

/** The Analytics tab's default view: clicks across ALL links, broken down
 * by country and source (28-day window), plus the links that drew the most
 * clicks (each one drillable into its own per-link view). */
export async function getGlobalAnalytics(): Promise<GlobalAnalytics> {
  const [totals, byCountry, bySource, topLinks] = await Promise.all([
    pool.query<{ total_clicks: string; clicks_28d: string }>(
      `SELECT count(*) AS total_clicks,
              count(*) FILTER (WHERE clicked_at >= now() - interval '28 days') AS clicks_28d
         FROM short_link_clicks`,
    ),
    pool.query<{ country: string | null; clicks: string }>(
      `SELECT country, count(*) AS clicks FROM short_link_clicks
        WHERE clicked_at >= now() - interval '28 days'
        GROUP BY country ORDER BY clicks DESC LIMIT 50`,
    ),
    pool.query<{ source: string | null; clicks: string }>(
      `SELECT source, count(*) AS clicks FROM short_link_clicks
        WHERE clicked_at >= now() - interval '28 days'
        GROUP BY source ORDER BY clicks DESC LIMIT 50`,
    ),
    pool.query<{ id: number; slug: string; label: string; clicks_28d: string; total_clicks: string }>(
      `SELECT l.id, l.slug, l.label,
              count(c.id) FILTER (WHERE c.clicked_at >= now() - interval '28 days') AS clicks_28d,
              count(c.id) AS total_clicks
         FROM short_links l
         LEFT JOIN short_link_clicks c ON c.link_id = l.id
        GROUP BY l.id
        ORDER BY clicks_28d DESC, total_clicks DESC, l.created_at DESC
        LIMIT 10`,
    ),
  ]);

  return {
    total_clicks: Number(totals.rows[0]?.total_clicks ?? 0),
    clicks_28d: Number(totals.rows[0]?.clicks_28d ?? 0),
    by_country: byCountry.rows.map((r) => ({ code: r.country || "", country: countryName(r.country) || "Unknown", clicks: Number(r.clicks) })),
    by_source: bySource.rows.map((r) => ({ source: r.source || "Direct", clicks: Number(r.clicks) })),
    top_links: topLinks.rows.map((r) => ({ id: Number(r.id), slug: r.slug, label: r.label, clicks_28d: Number(r.clicks_28d), total_clicks: Number(r.total_clicks) })),
  };
}

export async function addConversion(
  linkId: number,
  data: { amount: number | null; currency: string; note: string; occurred_at: string | null },
  actor: string | null,
): Promise<void> {
  await pool.query(
    `INSERT INTO short_link_conversions (link_id, amount, currency, note, occurred_at, created_by)
     VALUES ($1, $2, $3, $4, COALESCE($5::timestamptz, now()), $6)`,
    [linkId, data.amount, data.currency || "USD", data.note || "", data.occurred_at, actor],
  );
}

export async function deleteConversion(linkId: number, conversionId: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM short_link_conversions WHERE id = $1 AND link_id = $2", [conversionId, linkId]);
  return (result.rowCount ?? 0) > 0;
}

/** Shape a link for API/MCP responses (adds the full public short URL). */
export function serializeLink(link: ShortLink, siteUrl: string): ShortLink & { short_url: string } {
  return { ...link, short_url: `${siteUrl.replace(/\/$/, "")}/${link.slug}` };
}
