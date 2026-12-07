import test from "node:test";
import assert from "node:assert/strict";
import { renderCtaBlockHtml, normalizeCtaBlockInput, ctaBlockPlaceholder } from "../src/lib/blogCtaBlocks.ts";

function block(overrides = {}) {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    name: "Test block",
    headingPlain: "Want to run this on",
    headingAccent: "your own VPS?",
    subheading: "Here's where I got mine.",
    disclosure: "Referral links.",
    buttons: [
      { label: "Try Hostinger VPS", href: "https://example.com/hostinger", iconUrl: "https://example.com/icon.webp", style: "gradient", colorFrom: "#7c3aed", colorTo: "#4c1d95", borderColor: "#2563eb", textColor: "#1b1a17" },
      { label: "Try Vultr VPS", href: "https://example.com/vultr", iconUrl: "", style: "outline", colorFrom: "#7c3aed", colorTo: "#4c1d95", borderColor: "#2563eb", textColor: "#1b1a17" },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

test("renderCtaBlockHtml renders both buttons at the same fixed width", () => {
  const html = renderCtaBlockHtml(block());
  assert.ok(html.includes("Try Hostinger VPS"));
  assert.ok(html.includes("Try Vultr VPS"));
  assert.equal((html.match(/width:190px/g) || []).length, 2);
});

test("renderCtaBlockHtml escapes button labels and hrefs", () => {
  const html = renderCtaBlockHtml(block({
    buttons: [{ label: '<script>alert(1)</script>', href: "https://example.com/\"onmouseover=alert(1)", iconUrl: "", style: "gradient", colorFrom: "#000", colorTo: "#111", borderColor: "#000", textColor: "#000" }],
  }));
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes('"onmouseover'));
});

test("renderCtaBlockHtml skips a button with no label or href", () => {
  const html = renderCtaBlockHtml(block({ buttons: [{ label: "", href: "", iconUrl: "", style: "gradient", colorFrom: "#000", colorTo: "#111", borderColor: "#000", textColor: "#000" }] }));
  assert.ok(!html.includes("<a "));
});

test("normalizeCtaBlockInput trims and caps field lengths", () => {
  const input = normalizeCtaBlockInput({ name: "  My Block  ", headingPlain: "x".repeat(300), buttons: [{ label: "Go", href: "https://example.com" }] });
  assert.equal(input.name, "My Block");
  assert.equal(input.headingPlain.length, 200);
  assert.equal(input.buttons.length, 1);
  assert.equal(input.buttons[0].style, "gradient");
});

test("ctaBlockPlaceholder produces the exact embeddable marker", () => {
  assert.equal(ctaBlockPlaceholder("abc-123"), '<div data-cta-block="abc-123"></div>');
});
