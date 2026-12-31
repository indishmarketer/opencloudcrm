import test from "node:test";
import assert from "node:assert/strict";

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
