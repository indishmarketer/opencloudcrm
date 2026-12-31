import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const { dynamicOgCardUrl } = await import("../src/lib/ogImage.ts");

test("dynamicOgCardUrl encodes title, subtitle, and eyebrow safely", () => {
  const url = dynamicOgCardUrl({
    title: "ChatGPT vs Google Gemini",
    description: "Compare pricing and features side by side.",
    eyebrow: "AI Chatbots",
  });
  assert.ok(url.startsWith("/api/og/card?"));
  const parsed = new URL(url, "https://www.indishmarketer.com");
  assert.equal(parsed.pathname, "/api/og/card");
  assert.equal(parsed.searchParams.get("title"), "ChatGPT vs Google Gemini");
  assert.equal(parsed.searchParams.get("subtitle"), "Compare pricing and features side by side.");
  assert.equal(parsed.searchParams.get("eyebrow"), "AI Chatbots");
});

test("ToolShareButton includes LinkedIn, Facebook, WhatsApp, Instagram, and Copy link", () => {
  const src = fs.readFileSync(path.resolve("src/components/ToolShareButton.tsx"), "utf8");
  for (const needle of [
    "https://www.linkedin.com/sharing/share-offsite/",
    "https://www.facebook.com/sharer/sharer.php",
    "https://wa.me/",
    "https://www.instagram.com/direct/inbox/",
    "Copy link",
  ]) {
    assert.ok(src.includes(needle), `Missing ${needle} in ToolShareButton.tsx`);
  }
});

test("Tool directory pages do not emit synthetic AggregateRating schema markup", () => {
  for (const rel of [
    "src/app/tools/[category]/[slug]/page.tsx",
    "src/app/tools/[category]/compare/page.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(rel), "utf8");
    assert.ok(!src.includes("aggregateRating"), `${rel} must not emit aggregateRating schema`);
    assert.ok(!src.includes("AggregateRating"), `${rel} must not emit AggregateRating schema`);
  }
});
