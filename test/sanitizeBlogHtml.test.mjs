import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeBlogHtml } from "../src/lib/sanitizeBlogHtml.ts";

test("sanitizeBlogHtml removes script tags", () => {
  const input = `<p>Hello</p><script>alert(1)</script>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(!out.includes("<script"));
  assert.ok(out.includes("<p>Hello</p>"));
});

test("sanitizeBlogHtml strips javascript: URLs and event handlers", () => {
  const input = `<a href="javascript:alert(1)" onclick="alert(1)">click</a>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(!out.includes("javascript:"));
  assert.ok(!out.includes("onclick"));
});

test("sanitizeBlogHtml allows safe tags and https links", () => {
  const input = `<p><strong>hi</strong> <a href="https://example.com">link</a></p>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("<strong>hi</strong>"));
  assert.ok(out.includes('href="https://example.com"'));
});

test("sanitizeBlogHtml only allows https for images", () => {
  const input = `<img src="https://images.indishmarketer.com/a.webp" alt="x"><img src="http://evil.com/b.png">`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("images.indishmarketer.com"));
  assert.ok(!out.includes("evil.com"));
});

test("sanitizeBlogHtml allows only YouTube iframes", () => {
  const good = `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>`;
  const bad = `<iframe src="https://evil.com/embed"></iframe>`;
  assert.ok(sanitizeBlogHtml(good).includes("youtube.com"));
  assert.ok(!sanitizeBlogHtml(bad).includes("evil.com"));
});

test("sanitizeBlogHtml escapes inline handlers even via transform", () => {
  const input = `<a href="https://example.com" target="_blank">x</a>`;
  const out = sanitizeBlogHtml(input);
  // transform adds rel for target blank
  assert.ok(out.includes('rel="noopener noreferrer"') || out.includes("noopener"));
});

test("sanitizeBlogHtml preserves an author-set rel like sponsored/nofollow on target=_blank links", () => {
  const input = `<a href="https://example.com" target="_blank" rel="sponsored nofollow">buy</a>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("sponsored"));
  assert.ok(out.includes("nofollow"));
  assert.ok(out.includes("noopener"));
  assert.ok(out.includes("noreferrer"));
});

test("sanitizeBlogHtml allows button-style inline CSS (text-decoration, display)", () => {
  const input = `<a href="https://example.com" style="display:inline-block;text-decoration:none;background-color:#1b1a17;color:#faf8f4;padding:10px;border-radius:8px;">Go</a>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("display:inline-block") || out.includes("display: inline-block"));
  assert.ok(out.includes("text-decoration:none") || out.includes("text-decoration: none"));
});

test("sanitizeBlogHtml allows a true responsive 16:9 iframe embed (aspect-ratio, height:auto)", () => {
  const input = `<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" style="width:100%;aspect-ratio:16/9;height:auto;"></iframe>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("aspect-ratio:16/9") || out.includes("aspect-ratio: 16/9"));
  assert.ok(out.includes("height:auto") || out.includes("height: auto"));
});

test("sanitizeBlogHtml keeps an inline icon inline (display:inline-block + vertical-align), not stacked by the img{display:block} reset", () => {
  const input = `<a href="https://example.com" style="display:inline-block;"><img src="https://images.indishmarketer.com/icon.webp" alt="" style="display:inline-block;vertical-align:middle;width:18px;height:18px;">Buy now</a>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("display:inline-block") || out.includes("display: inline-block"));
  assert.ok(out.includes("vertical-align:middle") || out.includes("vertical-align: middle"));
});

test("sanitizeBlogHtml allows a linear-gradient button background", () => {
  const input = `<a href="https://example.com" style="background:linear-gradient(135deg, #6b21a8, #4c1d95);">Go</a>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("linear-gradient(135deg, #6b21a8, #4c1d95)") || out.includes("linear-gradient(135deg,#6b21a8,#4c1d95)"));
});

test("sanitizeBlogHtml allows box-shadow and border-bottom", () => {
  const input = `<div style="box-shadow:0 10px 30px rgba(107,33,168,0.25);"><span style="border-bottom:3px solid #f5a623;">text</span></div>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes("box-shadow"));
  assert.ok(out.includes("border-bottom"));
});

test("sanitizeBlogHtml preserves an empty data-cta-block placeholder div", () => {
  const input = `<p>a</p><div data-cta-block="11111111-1111-1111-1111-111111111111"></div><p>b</p>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(out.includes('data-cta-block="11111111-1111-1111-1111-111111111111"'));
  assert.ok(out.includes("<div"));
});

test("sanitizeBlogHtml rejects a gradient background using url()", () => {
  const input = `<div style="background:linear-gradient(url(javascript:alert(1)), red);">x</div>`;
  const out = sanitizeBlogHtml(input);
  assert.ok(!out.includes("url("));
});
