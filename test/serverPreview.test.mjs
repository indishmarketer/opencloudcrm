import test from "node:test";
import assert from "node:assert/strict";
import { isServerDirectoryPreview } from "../src/lib/serverDirectoryVisibility.ts";
import { rankSearchResults, PUBLIC_SITE_PAGES } from "../src/lib/publicSitePages.ts";

test("site search excludes server previews, including nested results, while retaining other pages", () => {
  const candidates = [...PUBLIC_SITE_PAGES, { title: "Server guide", desc: "VPS server guide", type: "page", url: "/guides/server" }, { title: "Server plan", desc: "VPS", type: "page", url: "/servers/plans/provider/plan" }];
  const results = rankSearchResults(candidates, "server");
  assert.ok(results.some((result) => result.url === "/guides/server"));
  assert.ok(results.every((result) => !isServerDirectoryPreview(result.url)));
  assert.ok(PUBLIC_SITE_PAGES.filter((page) => isServerDirectoryPreview(page.url)).every((page) => page.noindex));
});

test("robots blocks server pages even when an owner-added allow rule targets them", async (t) => {
  globalThis._pgPool = { on() {}, async query() { return { rows: [{ value: JSON.stringify({ robotsExtraAllow: ["/servers/providers/example", "/guides"], robotsExtraDisallow: ["/custom-private"] }) }] }; } };
  t.after(() => { delete globalThis._pgPool; });
  const { default: robots } = await import("../src/app/robots.ts");
  const result = await robots();
  assert.ok(result.rules.disallow.includes("/servers"));
  assert.ok(result.rules.disallow.includes("/servers/"));
  assert.ok(result.rules.disallow.includes("/custom-private"));
  assert.ok(result.rules.allow.includes("/guides"));
  assert.ok(!result.rules.allow.some((path) => isServerDirectoryPreview(path)));
});
