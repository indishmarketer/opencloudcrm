import test from "node:test";
import assert from "node:assert/strict";
import { isServerDirectoryPreview, SERVER_DIRECTORY_PUBLIC_DISCOVERY } from "../src/lib/serverDirectoryVisibility.ts";

test("server directory is public: no path is treated as a hidden preview", () => {
  assert.equal(SERVER_DIRECTORY_PUBLIC_DISCOVERY, true);
  assert.equal(isServerDirectoryPreview("/servers"), false);
  assert.equal(isServerDirectoryPreview("/servers/plans/provider/plan"), false);
});

test("robots allows server pages and keeps owner rules", async (t) => {
  globalThis._pgPool = { on() {}, async query() { return { rows: [{ value: JSON.stringify({ robotsExtraAllow: ["/servers/providers/example", "/guides"], robotsExtraDisallow: ["/custom-private"] }) }] }; } };
  t.after(() => { delete globalThis._pgPool; });
  const { default: robots } = await import("../src/app/robots.ts");
  const result = await robots();
  assert.ok(!result.rules.disallow.includes("/servers"));
  assert.ok(!result.rules.disallow.includes("/servers/"));
  assert.ok(result.rules.disallow.includes("/custom-private"));
  assert.ok(result.rules.allow.includes("/guides"));
  assert.ok(result.rules.allow.includes("/servers/providers/example"));
});
