import test from "node:test";
import assert from "node:assert/strict";

const { cleanToolUrl, PRICING_TYPES, STATUS_LABELS, TOOL_STATUSES } = await import("../src/lib/directoryFields.ts");

test("tool links accept websites and GitHub repos", () => {
  assert.equal(cleanToolUrl("https://tale.dev"), "https://tale.dev/");
  assert.equal(cleanToolUrl(" https://github.com/n8n-io/n8n "), "https://github.com/n8n-io/n8n");
  assert.equal(cleanToolUrl("http://example.com/x?y=1"), "http://example.com/x?y=1");
});

test("tool links refuse script, data, and credential URLs", () => {
  assert.equal(cleanToolUrl("javascript:alert(1)"), null);
  assert.equal(cleanToolUrl("data:text/html,hi"), null);
  assert.equal(cleanToolUrl("https://user:pass@example.com"), null);
  assert.equal(cleanToolUrl("not a url"), null);
  assert.equal(cleanToolUrl(""), null);
  assert.equal(cleanToolUrl(42), null);
});

test("every status has a label and pricing types are stable", () => {
  for (const s of TOOL_STATUSES) assert.ok(STATUS_LABELS[s]);
  assert.deepEqual([...PRICING_TYPES], ["free", "freemium", "paid", "free_api", "paid_api"]);
});

const { parseDescription, metaFromDescription, screenshotAlt } = await import("../src/lib/directoryFields.ts");

test("descriptions split into paragraphs, headings, and lists", () => {
  const blocks = parseDescription("Intro line one\nstill intro.\n\n## What it does\n- Fast\n- Cheap\n\nLast bit.");
  assert.deepEqual(blocks, [
    { type: "paragraph", text: "Intro line one still intro." },
    { type: "heading", text: "What it does" },
    { type: "list", items: ["Fast", "Cheap"] },
    { type: "paragraph", text: "Last bit." },
  ]);
  assert.deepEqual(parseDescription(null), []);
});

test("meta snippet uses the first paragraph and cuts on a word", () => {
  assert.equal(metaFromDescription("## Heading\n\nShort intro.\n\nMore."), "Short intro.");
  const long = metaFromDescription("word ".repeat(60));
  assert.ok(long.length <= 160 && long.endsWith("...") && !long.includes("wor..."));
});

test("screenshot alt falls back to the tool name", () => {
  assert.equal(screenshotAlt("Stripe", "u1", { u1: "Stripe pricing page" }, 0), "Stripe pricing page");
  assert.equal(screenshotAlt("Stripe", "u2", {}, 1), "Stripe screenshot 2");
});

const {
  cleanTextList,
  cleanQuickDetails,
  cleanRating,
  cleanReviewCount,
  splitAboutAndHighlights,
  buildWhoItsForAndLimitations,
  parseStructuredToolContent,
} = await import("../src/lib/directoryFields.ts");

test("cleanRating and cleanReviewCount clamp and sanitize bounds", () => {
  assert.equal(cleanRating(4.84), 4.8);
  assert.equal(cleanRating("5"), 5);
  assert.equal(cleanRating(-1), null);
  assert.equal(cleanRating(5.5), null);
  assert.equal(cleanRating(""), null);
  assert.equal(cleanReviewCount(124.7), 124);
  assert.equal(cleanReviewCount(-5), 0);
});

test("cleanTextList and cleanQuickDetails strip empty entries and respect limits", () => {
  assert.deepEqual(cleanTextList(["  Fast setup ", "", 123, "Open source"]), ["Fast setup", "Open source"]);
  assert.deepEqual(
    cleanQuickDetails([
      { label: " Pricing ", value: " Freemium " },
      { label: "", value: "Ignored" },
      { label: "Self-Hosting", value: "Docker" },
    ]),
    [
      { label: "Pricing", value: "Freemium" },
      { label: "Self-Hosting", value: "Docker" },
    ],
  );
});

test("splitAboutAndHighlights extracts bullet list fallback or uses explicit highlights", () => {
  const fromDesc = splitAboutAndHighlights("Intro paragraph.\n\n## Features\n- Drag-and-drop\n- Self-hosted", []);
  assert.deepEqual(fromDesc.highlights, ["Drag-and-drop", "Self-hosted"]);
  assert.deepEqual(fromDesc.prose, [
    { type: "paragraph", text: "Intro paragraph." },
    { type: "heading", text: "Features" },
  ]);

  const explicit = splitAboutAndHighlights("Intro.\n\n- Bullet", ["Custom highlight"]);
  assert.deepEqual(explicit.highlights, ["Custom highlight"]);
  assert.equal(explicit.prose.length, 2);
});

test("buildWhoItsForAndLimitations always provides structured lists with custom priority", () => {
  const fallback = buildWhoItsForAndLimitations({
    name: "Activepieces",
    category_name: "Automation Tools",
    pricing_type: "freemium",
  });
  assert.ok(fallback.whoItsFor.length >= 2);
  assert.ok(fallback.limitations.length >= 2);

  const custom = buildWhoItsForAndLimitations({
    name: "Activepieces",
    pricing_type: "freemium",
    who_its_for: ["Self-hosting teams"],
    limitations: ["Needs Docker"],
  });
  assert.deepEqual(custom.whoItsFor, ["Self-hosting teams"]);
  assert.deepEqual(custom.limitations, ["Needs Docker"]);
});

test("parseStructuredToolContent separates intro, pointers, who its for, pricing, and alternatives", () => {
  const parsed = parseStructuredToolContent({
    name: "Activepieces",
    pricing_type: "freemium",
    category_name: "Automation Tools",
    description: [
      "Activepieces connects your apps and automates repetitive workflows.",
      "",
      "## What you can do with Activepieces",
      "- Build automations with a drag and drop editor",
      "- Connect to 700+ apps",
      "",
      "## Who it's for",
      "Great if Zapier feels too pricey. Works for developers and non-technical teams.",
      "",
      "## Pricing",
      "Free plan to get started, plus paid cloud plans.",
      "",
      "## Alternatives to Activepieces",
      "n8n, Make, or Zapier.",
    ].join("\n"),
  });

  assert.equal(parsed.aboutSummary, "Activepieces connects your apps and automates repetitive workflows.");
  assert.deepEqual(parsed.highlights, [
    "Build automations with a drag and drop editor",
    "Connect to 700+ apps",
  ]);
  assert.deepEqual(parsed.whoItsFor, [
    "Great if Zapier feels too pricey",
    "Works for developers and non-technical teams",
  ]);
  assert.equal(parsed.pricingDetail, "Free plan to get started, plus paid cloud plans.");
  assert.equal(parsed.alternativesDetail, "n8n, Make, or Zapier.");
});
