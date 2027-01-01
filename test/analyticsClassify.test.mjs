import test from "node:test";
import assert from "node:assert/strict";
import { classifyChannel, cleanPath, isBotUserAgent, isRangeKey, parseUserAgent, rangeBounds, rangeLabel } from "../src/lib/analyticsClassify.ts";

const SITE = "example.com";

test("classifyChannel: referrer-based grouping", () => {
  assert.equal(classifyChannel({ referrer: "https://www.google.com/", siteHost: SITE }).channel, "organic_search");
  assert.equal(classifyChannel({ referrer: "https://yandex.ru/search?text=x", siteHost: SITE }).source, "yandex");
  assert.equal(classifyChannel({ referrer: "https://chatgpt.com/", siteHost: SITE }).channel, "ai_assistant");
  assert.equal(classifyChannel({ referrer: "https://www.perplexity.ai/search", siteHost: SITE }).source, "perplexity");
  assert.equal(classifyChannel({ referrer: "https://gemini.google.com/app", siteHost: SITE }).channel, "ai_assistant");
  assert.equal(classifyChannel({ referrer: "https://l.facebook.com/", siteHost: SITE }).channel, "organic_social");
  assert.equal(classifyChannel({ referrer: "https://t.co/abc", siteHost: SITE }).source, "x");
  assert.equal(classifyChannel({ referrer: "https://www.youtube.com/", siteHost: SITE }).channel, "video");
  assert.equal(classifyChannel({ referrer: "https://blog.other.org/post", siteHost: SITE }).channel, "referral");
  assert.equal(classifyChannel({ referrer: "https://www.example.com/blog", siteHost: SITE }).channel, "internal");
  assert.equal(classifyChannel({ referrer: null, siteHost: SITE }).channel, "direct");
});

test("classifyChannel: UTM and click ids win over the referrer", () => {
  assert.equal(classifyChannel({ referrer: "https://www.google.com/", utmSource: "newsletter", utmMedium: "email" }).channel, "email");
  assert.equal(classifyChannel({ utmSource: "google", utmMedium: "cpc" }).channel, "paid_search");
  assert.equal(classifyChannel({ clickId: "gclid" }).channel, "paid_search");
  assert.equal(classifyChannel({ clickId: "msclkid" }).source, "bing");
  assert.equal(classifyChannel({ utmSource: "facebook", utmMedium: "paid_social" }).channel, "paid_social");
  assert.equal(classifyChannel({ utmSource: "linkedin" }).channel, "organic_social");
  assert.equal(classifyChannel({ utmSource: "chatgpt.com" }).channel, "ai_assistant");
  assert.equal(classifyChannel({ utmSource: "youtube" }).channel, "video");
  assert.equal(classifyChannel({ utmSource: "partner-site" }).channel, "referral");
  assert.equal(classifyChannel({ clickId: "fbclid" }).channel, "organic_social");
});

test("isBotUserAgent", () => {
  assert.equal(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), true);
  assert.equal(isBotUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/120.0 Safari/537.36"), true);
  assert.equal(isBotUserAgent(""), true);
  assert.equal(isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"), false);
});

test("parseUserAgent", () => {
  const iphone = parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1");
  assert.deepEqual(iphone, { device: "mobile", browser: "Safari", os: "iOS" });
  const win = parseUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0");
  assert.deepEqual(win, { device: "desktop", browser: "Edge", os: "Windows" });
  assert.equal(parseUserAgent("Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131.0 Safari/537.36").device, "tablet");
});

test("cleanPath strips queries, hashes and trailing slashes", () => {
  assert.equal(cleanPath("/blog/post/?utm_source=x#top"), "/blog/post");
  assert.equal(cleanPath("https://example.com/a/b?token=secret"), "/a/b");
  assert.equal(cleanPath(""), "/");
  assert.equal(cleanPath("/"), "/");
});

test("rangeBounds uses India calendar days", () => {
  // 2026-12-24 10:00 IST = 04:30 UTC
  const now = new Date("2026-12-24T04:30:00Z");
  const today = rangeBounds("today", now);
  assert.equal(today.start.toISOString(), "2026-12-23T18:30:00.000Z");
  assert.equal(today.startDate, "2026-12-24");
  const y = rangeBounds("yesterday", now);
  assert.equal(y.startDate, "2026-12-23");
  assert.equal(y.endDate, "2026-12-23");
  assert.equal(y.end.toISOString(), "2026-12-23T18:30:00.000Z");
  const w = rangeBounds("7d", now);
  assert.equal(w.startDate, "2026-12-18");
  assert.equal(w.prevEnd.toISOString(), w.start.toISOString());
});

test("custom ranges: validation, bounds and label", () => {
  assert.equal(isRangeKey("c:2026-12-20:2026-12-22"), true);
  assert.equal(isRangeKey("c:2026-12-22:2026-12-20"), false, "end before start");
  assert.equal(isRangeKey("c:2026-02-30:2026-03-01"), false, "impossible date");
  assert.equal(isRangeKey("c:2024-01-01:2026-12-01"), false, "too long");
  assert.equal(isRangeKey("3d"), false);
  const now = new Date("2026-12-24T04:30:00Z");
  const b = rangeBounds("c:2026-12-20:2026-12-22", now);
  assert.equal(b.days, 3);
  assert.equal(b.start.toISOString(), "2026-12-19T18:30:00.000Z");
  assert.equal(b.end.toISOString(), "2026-12-22T18:30:00.000Z");
  assert.equal(b.startDate, "2026-12-20");
  assert.equal(b.endDate, "2026-12-22");
  assert.equal(b.prevStart.toISOString(), "2026-12-16T18:30:00.000Z");
  // A custom span ending today stops at "now".
  assert.equal(rangeBounds("c:2026-12-23:2026-12-24", now).end.toISOString(), now.toISOString());
  assert.equal(rangeLabel("c:2026-12-20:2026-12-22"), "20 Dec 2026 to 22 Dec 2026");
  assert.equal(rangeLabel("7d"), "Last 7 days");
});

test("isBotUserAgent rejects identities with no real browser engine", () => {
  assert.equal(isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) CustomFetcher/3.1 (+contact)"), true);
  assert.equal(isBotUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0"), false);
  assert.equal(isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"), false, "in-app iOS webviews still contain Gecko");
});

test("iPhone in-app browsers are labelled, not Other", () => {
  assert.equal(parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]").browser, "In-app browser");
});

test("detectApp: in-app browsers and Android package names", async () => {
  const { detectApp } = await import("../src/lib/analyticsClassify.ts");
  assert.equal(detectApp("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0"), "Instagram");
  assert.equal(detectApp("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0;]"), "Facebook");
  assert.equal(detectApp("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/300.0 Mobile/15E148 Safari/604.1"), "Google app");
  assert.equal(detectApp("Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"), "Android app (unnamed)");
  assert.equal(detectApp("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", "org.telegram.messenger"), "Telegram");
  assert.equal(detectApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", "com.android.chrome"), null);
  assert.equal(detectApp("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"), null);
});

test("classifyChannel: app clues for visits with no referrer", () => {
  assert.deepEqual(
    [classifyChannel({ referrer: "android-app://org.telegram.messenger/" }).channel, classifyChannel({ referrer: "android-app://org.telegram.messenger/" }).source],
    ["organic_social", "telegram"],
  );
  assert.equal(classifyChannel({ referrer: "android-app://com.google.android.gm/" }).channel, "email");
  assert.equal(classifyChannel({ referrer: "android-app://com.openai.chatgpt/" }).channel, "ai_assistant");
  assert.equal(classifyChannel({ referrer: "android-app://com.unknown.thing/" }).channel, "referral");
  assert.equal(classifyChannel({ app: "Instagram" }).source, "instagram");
  assert.equal(classifyChannel({ app: "Google app" }).channel, "organic_search");
  assert.equal(classifyChannel({ app: "Android app (unnamed)" }).channel, "direct");
  assert.equal(classifyChannel({ params: new URLSearchParams("igsh=abc") }).source, "instagram");
  assert.equal(classifyChannel({ params: new URLSearchParams("ref=reddit") }).source, "reddit");
  assert.equal(classifyChannel({ utmSource: "copy-link", utmMedium: "share" }).channel, "organic_social");
  // A real referrer still wins over the app.
  assert.equal(classifyChannel({ referrer: "https://www.google.com/", app: "Instagram" }).channel, "organic_search");
});

test("safeQuery and parseFoundVia", async () => {
  const { safeQuery, parseFoundVia } = await import("../src/lib/analyticsClassify.ts");
  assert.equal(safeQuery("?si=abc&token=secret&email=a%40b.com&x=1"), "si=abc&x=1");
  assert.equal(safeQuery(""), null);
  assert.equal(safeQuery("?reset_code=1"), null);
  assert.equal(parseFoundVia("youtube"), "youtube");
  assert.equal(parseFoundVia("nope"), null);
  assert.equal(parseFoundVia("other", "  a   Discord server "), "other:a Discord server");
  assert.equal(parseFoundVia("other", ""), "other");
});
