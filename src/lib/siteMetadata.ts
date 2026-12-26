import ipaddr from "ipaddr.js";
import { SITE_NAME } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { isCloudflareRuntime, loadOptionalModule } from "@/lib/runtime";

const BOT_USER_AGENT = `${SITE_NAME.replace(/\s+/g, "")}Bot/1.0 (+${SITE_URL}/tools)`;

/**
 * Reads the public metadata off a URL someone pasted into the tool submit
 * form, so they get a prefilled listing instead of five empty boxes.
 *
 * This fetches a URL chosen by an anonymous visitor, which is a server-side
 * request forgery hole if written naively, so it follows the same rules as
 * `fetchSafeRemoteImage`: resolve the hostname first, refuse anything that
 * is not a public unicast address, then pin the connection to the address
 * we checked, so a second DNS lookup cannot swap in 127.0.0.1 or a cloud
 * metadata endpoint. Redirects are re-checked the same way rather than
 * followed blindly, and the body is capped and timed out.
 *
 * Kept separate from safeRemoteImage.ts rather than folded into it: that
 * one exists to refuse anything that is not an image, which is exactly
 * what it should keep doing. The duplicated part is the DNS guard, and
 * repeating it beats loosening the image fetcher's content-type check.
 */

const MAX_HTML_BYTES = 512 * 1024;
const TIMEOUT_MS = 8000;

function assertPublicIp(address: string): void {
  if (ipaddr.process(address).range() !== "unicast") {
    throw new Error("That address is not reachable.");
  }
}

export function assertPublicHostname(hostname: string): void {
  const lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !lower ||
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    throw new Error("That address is not reachable.");
  }
  if (ipaddr.isValid(lower)) {
    assertPublicIp(lower);
  }
}

async function fetchHtmlEdge(rawUrl: string): Promise<{ html: string; finalUrl: URL }> {
  let current = new URL(rawUrl);

  for (let hop = 0; hop <= 3; hop++) {
    if (!["http:", "https:"].includes(current.protocol)) {
      throw new Error("Only http and https links work here.");
    }
    if (current.username || current.password) {
      throw new Error("Remove the credentials from that link.");
    }
    assertPublicHostname(current.hostname);

    const response = await fetch(current.toString(), {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "user-agent": BOT_USER_AGENT,
        accept: "text/html,application/xhtml+xml",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => {});
      if (!location) throw new Error("That link redirects somewhere invalid.");
      current = new URL(location, current);
      continue;
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {});
      throw new Error("That site did not return a page.");
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("html")) {
      await response.body?.cancel().catch(() => {});
      throw new Error("That link is not a web page.");
    }

    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_HTML_BYTES) break;
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    }
    return { html: Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8"), finalUrl: current };
  }

  throw new Error("That link redirects too many times.");
}

/**
 * Fetches a page's HTML under the SSRF rules above. Exported because the
 * directory's badge check needs the same guarantees: it also fetches a URL
 * a stranger supplied, and it would be the same hole written twice.
 */
export async function fetchSafeHtml(rawUrl: string): Promise<{ html: string; finalUrl: URL }> {
  return fetchHtml(rawUrl);
}

async function fetchHtml(rawUrl: string): Promise<{ html: string; finalUrl: URL }> {
  if (isCloudflareRuntime()) {
    return fetchHtmlEdge(rawUrl);
  }

  const dns = await loadOptionalModule<typeof import("node:dns")>("node:dns");
  const undici = await loadOptionalModule<typeof import("undici")>("undici");
  if (!dns?.promises || !undici?.Agent || !undici?.request) {
    return fetchHtmlEdge(rawUrl);
  }

  let current = new URL(rawUrl);

  for (let hop = 0; hop <= 3; hop++) {
    if (!["http:", "https:"].includes(current.protocol)) {
      throw new Error("Only http and https links work here.");
    }
    if (current.username || current.password) {
      throw new Error("Remove the credentials from that link.");
    }

    assertPublicHostname(current.hostname);
    const records = await dns.promises.lookup(current.hostname, { all: true, verbatim: true });
    if (records.length === 0) throw new Error("That domain did not resolve.");
    records.forEach(({ address }) => assertPublicIp(address));
    const [selected] = records;
    const dispatcher = new undici.Agent({
      connect: {
        lookup(_hostname, options, callback) {
          if (options?.all) callback(null, [{ address: selected.address, family: selected.family }]);
          else callback(null, selected.address, selected.family as 4 | 6);
        },
      },
    });
    try {
      const response = await undici.request(current, {
        dispatcher,
        headersTimeout: TIMEOUT_MS,
        bodyTimeout: TIMEOUT_MS,
        headers: {
          // Named, with a contact URL: some sites block unknown agents, and
          // anyone wondering who is fetching them should be able to find out.
          "user-agent": BOT_USER_AGENT,
          accept: "text/html,application/xhtml+xml",
        },
      });

      if (response.statusCode >= 300 && response.statusCode < 400) {
        const location = response.headers.location;
        await response.body.dump();
        if (typeof location !== "string") throw new Error("That link redirects somewhere invalid.");
        current = new URL(location, current);
        continue;
      }
      if (response.statusCode !== 200) {
        await response.body.dump();
        throw new Error("That site did not return a page.");
      }

      const contentType = String(response.headers["content-type"] || "").toLowerCase();
      if (!contentType.includes("html")) {
        await response.body.dump();
        throw new Error("That link is not a web page.");
      }

      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        // Metadata lives in the head, so a truncated document is still fine.
        if (size > MAX_HTML_BYTES) break;
        chunks.push(Buffer.from(chunk));
      }
      return { html: Buffer.concat(chunks).toString("utf8"), finalUrl: current };
    } finally {
      // destroy, not close: the error paths above throw without draining
      // the body, and close() would wait on it forever.
      await dispatcher.destroy();
    }
  }

  throw new Error("That link redirects too many times.");
}

/** Decodes the handful of HTML entities that actually turn up in title and
 * description tags. A full entity table is not worth it for text the
 * submitter is about to edit by hand anyway. */
function decodeEntities(input: string): string {
  return input
    .replace(/&(#\d+|#x[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity: string) => {
      const key = entity.toLowerCase();
      if (key === "amp") return "&";
      if (key === "lt") return "<";
      if (key === "gt") return ">";
      if (key === "quot") return '"';
      if (key === "apos") return "'";
      if (key === "nbsp") return " ";
      if (key.startsWith("#x")) return String.fromCodePoint(parseInt(key.slice(2), 16));
      if (key.startsWith("#")) return String.fromCodePoint(parseInt(key.slice(1), 10));
      return match;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function metaContent(html: string, attribute: "property" | "name", value: string): string | null {
  // Attribute order varies between sites, so find a meta tag carrying the
  // key and pull content out of it, rather than assuming content is second.
  const tagPattern = new RegExp(`<meta\\b[^>]*\\b${attribute}\\s*=\\s*["']${value}["'][^>]*>`, "i");
  const tag = html.match(tagPattern)?.[0];
  if (!tag) return null;
  const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
  return content ? decodeEntities(content) : null;
}

export type SiteMetadata = {
  /** Best guess at the product's name, for the listing title. */
  name: string | null;
  /** One line, for the tagline field. */
  tagline: string | null;
  /** Longer copy, for the description field. */
  description: string | null;
  /** Suggested bullet points extracted from the page for "What You Can Do". */
  highlights: string[];
  /** Best-effort pricing guess from page copy. */
  pricing_type: "free" | "freemium" | "paid" | null;
  /** An absolute icon/logo URL found in <link rel="icon|apple-touch-icon">. */
  logo: string | null;
  /** An absolute og:image URL, offered as a first screenshot. */
  image: string | null;
  /** The URL after redirects, so a pasted http link is stored as https. */
  url: string;
};

/**
 * The parsing half, split from the fetching half so it can be tested
 * without a network or a database (see test/siteMetadata.test.mjs). All the
 * guesswork about which tag means what lives here.
 */
export function parseSiteMetadata(html: string, finalUrl: URL): SiteMetadata {
  const ogTitle = metaContent(html, "property", "og:title");
  const siteName = metaContent(html, "property", "og:site_name");
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = titleTag ? decodeEntities(titleTag) : null;

  const ogDescription = metaContent(html, "property", "og:description");
  const metaDescription = metaContent(html, "name", "description");

  // og:site_name is the product's actual name far more often than <title>,
  // which tends to be "Name: a whole sentence about the product". Falling
  // back to the title, the part before a separator is the name often
  // enough to be a useful default.
  // The class covers a pipe, a hyphen, and the two long dashes other sites
  // put between a product name and its tagline. Those two are written as
  // escapes rather than as the characters themselves, to keep this file
  // free of literal long dashes per the project's writing rule.
  const name = siteName || (title ? title.split(/\s+[|\u2013\u2014-]\s+/)[0] : null) || ogTitle;

  // The longer of the two descriptions becomes the body; whichever short
  // line is left over becomes the tagline.
  const description =
    [ogDescription, metaDescription]
      .filter((value): value is string => Boolean(value))
      .sort((a, b) => b.length - a.length)[0] ?? null;

  // A title is usually "Name | the actual tagline", and repeating the name
  // in the tagline field reads badly on a listing, so drop the prefix when
  // it is there. Stripe's og:title is literally "Stripe | Financial
  // Infrastructure to Grow Your Revenue"; the tagline is the half after
  // the separator.
  // Either end: Stripe puts the name first ("Stripe | Financial
  // Infrastructure..."), Notion puts it last ("The AI workspace that works
  // for you. | Notion"). Both read badly next to a Name field holding the
  // same word.
  const withoutName = (value: string): string => {
    if (!name) return value;
    const wanted = name.trim().toLowerCase();
    const match = value.match(/^(.*?)\s+[|:\u2013\u2014-]\s+(.*)$/);
    if (!match) return value;
    const [, before, after] = match;
    if (before.trim().toLowerCase() === wanted) return after.trim();
    if (after.trim().toLowerCase() === wanted) return before.trim();
    return value;
  };
  const rawTagline = ogTitle && ogTitle !== name ? ogTitle : metaDescription ?? ogDescription;
  const tagline = rawTagline ? withoutName(rawTagline) || null : null;

  let image: string | null = null;
  const rawImage = metaContent(html, "property", "og:image") || metaContent(html, "name", "twitter:image");
  if (rawImage) {
    try {
      const resolved = new URL(rawImage, finalUrl);
      if (["http:", "https:"].includes(resolved.protocol)) image = resolved.toString();
    } catch {
      // a malformed og:image is not worth failing the whole fetch over
    }
  }

  const trim = (value: string | null, max: number) =>
    value ? (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value) : null;

  const highlights: string[] = [];
  const seen = new Set<string>();
  const bodyHtml = html.replace(/<(script|style|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  for (const m of bodyHtml.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const plain = decodeEntities(m[1].replace(/<[^>]+>/g, " "));
    if (plain.length < 18 || plain.length > 90) continue;
    if (/^(home|about|blog|pricing|login|sign\s*up|contact|privacy|terms)/i.test(plain)) continue;
    const key = plain.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    highlights.push(plain);
    if (highlights.length >= 6) break;
  }

  const combinedText = `${ogTitle || ""} ${ogDescription || ""} ${metaDescription || ""}`.toLowerCase();
  let pricing_type: "free" | "freemium" | "paid" | null = null;
  if (/\b(open[- ]source|completely free|100% free|free forever)\b/.test(combinedText)) pricing_type = "free";
  else if (/\b(free tier|free plan|freemium|start for free|try for free)\b/.test(combinedText)) pricing_type = "freemium";
  else if (/\b(pricing|per month|\/mo|subscription)\b/.test(combinedText)) pricing_type = "paid";

  let logo: string | null = null;
  for (const relPattern of [
    /<link\b[^>]*\brel\s*=\s*["'][^"']*\bapple-touch-icon\b[^"']*["'][^>]*>/i,
    /<link\b[^>]*\brel\s*=\s*["'][^"']*\bicon\b[^"']*["'][^>]*>/i,
  ]) {
    const linkTag = html.match(relPattern)?.[0];
    const href = linkTag?.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    try {
      const resolved = new URL(href, finalUrl);
      if (["http:", "https:"].includes(resolved.protocol)) {
        logo = resolved.toString();
        break;
      }
    } catch {
      // ignore malformed icon href
    }
  }

  return {
    name: trim(name, 80),
    tagline: trim(tagline, 120),
    description: trim(description, 600),
    highlights,
    pricing_type,
    logo,
    image,
    url: finalUrl.toString(),
  };
}

/**
 * Best effort. Every field can come back null and the form still works:
 * this is a head start on typing, not a source of truth, and the submitter
 * edits all of it before anything is saved.
 */
export async function readSiteMetadata(rawUrl: string): Promise<SiteMetadata> {
  const { html, finalUrl } = await fetchHtml(rawUrl);
  return parseSiteMetadata(html, finalUrl);
}
