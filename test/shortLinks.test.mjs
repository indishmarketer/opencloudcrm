import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSlug,
  isValidSlug,
  isReservedSlug,
  normalizeDestination,
  classifySource,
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
