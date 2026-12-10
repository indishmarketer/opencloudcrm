import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSlug,
  isValidSlug,
  isReservedSlug,
  normalizeDestination,
  classifySource,
  isBotUserAgent,
  isNonHumanRequest,
  cleanSourceTag,
} from "../src/lib/shortLinks.ts";

test("normalizeSlug lowercases and strips slashes/whitespace", () => {
  assert.equal(normalizeSlug("  /Higgsfield/ "), "higgsfield");
  assert.equal(normalizeSlug("HOSTINGER"), "hostinger");
  assert.equal(normalizeSlug(null), "");
});

test("isValidSlug accepts single-segment slugs and rejects bad shapes", () => {
  assert.ok(isValidSlug("higgsfield"));
  assert.ok(isValidSlug("canva-pro-2026"));
  assert.ok(!isValidSlug("-leading"));
  assert.ok(!isValidSlug("trailing-"));
  assert.ok(!isValidSlug("has/slash"));
  assert.ok(!isValidSlug("has space"));
  assert.ok(!isValidSlug("Upper"));
  assert.ok(!isValidSlug(""));
  assert.ok(!isValidSlug("a".repeat(65)));
});

test("isReservedSlug blocks real routes, built-ins and system files", () => {
  for (const reserved of ["blog", "console", "courses", "login", "api", "about", "robots.txt", "sitemap.xml"]) {
    assert.ok(isReservedSlug(reserved), `${reserved} should be reserved`);
  }
  assert.ok(!isReservedSlug("higgsfield"));
  assert.ok(!isReservedSlug("hostinger"));
});

test("normalizeDestination requires a parseable http(s) URL and adds https", () => {
  assert.equal(normalizeDestination("higgsfield.ai/?ref=abc"), "https://higgsfield.ai/?ref=abc");
  assert.equal(normalizeDestination("https://x.com/a?b=c&d=e"), "https://x.com/a?b=c&d=e");
  assert.equal(normalizeDestination("javascript:alert(1)"), null);
  assert.equal(normalizeDestination("mailto:a@b.com"), null);
  assert.equal(normalizeDestination("not a url"), null);
  assert.equal(normalizeDestination("localhost"), null); // no dot in host
  assert.equal(normalizeDestination(""), null);
});

test("normalizeDestination preserves the full referral query string", () => {
  const long = "https://hostinger.com/affiliate?REFERRALCODE=INDISH&utm_source=yt&a=1&b=2";
  assert.equal(normalizeDestination(long), long);
});

test("isBotUserAgent catches crawlers, unfurlers, datacenter clients and empty UA", () => {
  for (const ua of [
    "facebookexternalhit/1.1",
    "Twitterbot/1.0",
    "Slackbot-LinkExpanding 1.0",
    "WhatsApp/2.23",
    "Mozilla/5.0 (compatible; bingbot/2.0)",
    "python-requests/2.31",
    "Go-http-client/2.0",
    "curl/8.1",
    "Google",
    "Google-Safety",
    "GoogleOther",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Cobrowsing/2.7",
    "",
    "   ",
    null,
  ]) {
    assert.ok(isBotUserAgent(ua), `${JSON.stringify(ua)} should be a bot`);
  }
});

test("isBotUserAgent allows real browsers (incl. the Google app's GSA token)", () => {
  assert.ok(!isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"));
  assert.ok(!isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"));
  assert.ok(!isBotUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 GSA/15.0"));
});

test("isNonHumanRequest flags prefetch/preview and non-navigation, allows real navigations", () => {
  assert.ok(isNonHumanRequest({ purpose: "prefetch" }));
  assert.ok(isNonHumanRequest({ secPurpose: "prefetch;prerender" }));
  assert.ok(isNonHumanRequest({ xMoz: "prefetch" }));
  assert.ok(isNonHumanRequest({ secFetchMode: "cors" }));
  assert.ok(isNonHumanRequest({ secFetchDest: "empty" }));
  // A real top-level click, and clients that send no such headers at all.
  assert.ok(!isNonHumanRequest({ secFetchMode: "navigate", secFetchDest: "document" }));
  assert.ok(!isNonHumanRequest({}));
});

test("cleanSourceTag sanitizes and limits the tag", () => {
  assert.equal(cleanSourceTag("medium"), "medium");
  assert.equal(cleanSourceTag("  YouTube Desc  "), "YouTube Desc");
  assert.equal(cleanSourceTag("<script>"), "script");
  assert.equal(cleanSourceTag(""), null);
  assert.equal(cleanSourceTag(null), null);
  assert.equal(cleanSourceTag("a".repeat(60)).length, 40);
});

test("classifySource maps known platforms, own host and direct", () => {
  assert.equal(classifySource("https://www.youtube.com/watch?v=1"), "YouTube");
  assert.equal(classifySource("https://youtu.be/abc"), "YouTube");
  assert.equal(classifySource("https://t.co/xyz"), "X (Twitter)");
  assert.equal(classifySource("https://medium.com/@me/post"), "Medium");
  assert.equal(classifySource(null), "Direct");
  assert.equal(classifySource(""), "Direct");
  assert.equal(classifySource("not-a-url"), "Direct");
  assert.equal(classifySource("https://www.indishmarketer.com/blog", "indishmarketer.com"), "Internal");
  assert.equal(classifySource("https://someblog.example.org/x"), "someblog.example.org");
});
