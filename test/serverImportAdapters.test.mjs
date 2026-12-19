import test from "node:test";
import assert from "node:assert/strict";
import { sourceSchema, stableJson } from "../src/lib/servers/importSchemas.ts";
import { normalizeSnapshot, readPricingResponse, fetchPriceSnapshot } from "../src/lib/servers/adapters.ts";
import { makeOffer } from "./fixtures/serverFinder.mjs";

const source = {
  provider_id: 1, name: "Provider pricing", adapter: "normalized_json", endpoint_url: "https://example.com/pricing.json", pricing_url: "https://example.com/pricing",
  credential_env: "", auth_header: "bearer", adapter_config: {}, enabled: false, auto_apply: false, notify_email: false,
  interval_minutes: 15, fresh_minutes: 30, expiry_minutes: 120, max_change_percent: 20,
};
const item = { external_id: "sku", pricing: makeOffer().pricing };
const mapped = { adapter: "mapped_json", adapter_config: { items_path: "data.plans", id_path: "sku", amount_path: "rates.monthly", currency_path: "currency", currency: "USD", billing_unit: "month", price_scope: "instance", complete_path: "complete", single_page: false } };

test("normalized feeds require complete nonempty unique snapshots and preserve decimal strings", () => {
  const normalized = normalizeSnapshot({ schema_version: 1, complete: true, items: [item] }, source);
  assert.equal(normalized[0].pricing.amount, "10");
  for (const raw of [{ schema_version: 1, complete: false, items: [item] }, { schema_version: 1, complete: true, items: [] }, { schema_version: 1, complete: true, items: [item, item] }, { schema_version: 1, complete: true, items: [{ ...item, pricing: { ...item.pricing, amount: -1 } }] }]) assert.throws(() => normalizeSnapshot(raw, source));
  assert.equal(stableJson({ b: 1, a: { y: 2, x: 3 } }), stableJson({ a: { x: 3, y: 2 }, b: 1 }));
});

test("mapped JSON extracts configured fields without inventing extras, tax, or hardware identity", () => {
  const rows = normalizeSnapshot({ complete: true, data: { plans: [{ sku: "vps-1", rates: { monthly: 12.99 }, currency: "EUR" }] } }, mapped);
  assert.equal(rows[0].pricing.amount, "12.99");
  assert.equal(rows[0].pricing.currency, "EUR");
  assert.equal(rows[0].pricing.completeness, "partial");
  assert.equal(rows[0].pricing.setup_fee, null);
  assert.equal(rows[0].identity, undefined);
  assert.throws(() => normalizeSnapshot({ complete: false, data: { plans: [] } }, mapped));
  assert.throws(() => normalizeSnapshot({ complete: true, next_cursor: "next-page", data: { plans: [{ sku: "vps-1", rates: { monthly: "10" }, currency: "USD" }] } }, mapped), /pagination_not_supported/);
  assert.throws(() => normalizeSnapshot({ complete: true, data: { plans: [{ sku: "x", rates: { monthly: 1000000000000.1234 }, currency: "USD" }] } }, mapped), /invalid_price/);
});

test("connection validation rejects credential URLs, private literals, unsafe paths, and invalid freshness windows", async () => {
  for (const endpoint_url of ["http://example.com/feed", "https://user:secret@example.com", "https://127.0.0.1/feed", "https://example.com:8443/feed", "https://example.com/feed?api_key=secret"]) assert.equal(sourceSchema.safeParse({ ...source, endpoint_url }).success, false, endpoint_url);
  assert.equal(sourceSchema.safeParse({ ...source, credential_env: "DATABASE_URL" }).success, false);
  assert.equal(sourceSchema.safeParse({ ...source, credential_env: "SERVER_PRICING_PROVIDER_TOKEN" }).success, true);
  assert.equal(sourceSchema.safeParse({ ...source, fresh_minutes: 15 }).success, false);
  assert.equal(sourceSchema.safeParse({ ...source, expiry_minutes: 20 }).success, false);
  assert.equal(sourceSchema.safeParse({ ...source, adapter: "mapped_json", adapter_config: { ...mapped.adapter_config, amount_path: "constructor.prototype" } }).success, false);
  await assert.rejects(fetchPriceSnapshot({ ...source, endpoint_url: "https://127.0.0.1/private" }), /unsafe_endpoint/);
});

function response(body, statusCode = 200, headers = { "content-type": "application/json" }) {
  return { statusCode, headers, body: { destroyed: false, destroy() { this.destroyed = true; }, async *[Symbol.asyncIterator]() { yield Buffer.isBuffer(body) ? body : Buffer.from(typeof body === "string" ? body : JSON.stringify(body)); } } };
}

test("HTTP handling rejects redirects, preserves retry guidance, and never returns provider error bodies", async () => {
  const redirect = response("credential echoed in body", 302, { location: "https://private.example.com" });
  await assert.rejects(readPricingResponse(redirect, source), (error) => error.code === "http_302" && error.retryable === false && !error.message.includes("credential"));
  assert.equal(redirect.body.destroyed, true);
  await assert.rejects(readPricingResponse(response("secret", 429, { "retry-after": "900" }), source), (error) => error.retryable && error.retryAfterSeconds === 900);
  await assert.rejects(readPricingResponse(response("secret", 503), source), (error) => error.retryable);
  await assert.rejects(readPricingResponse(response("secret", 401), source), (error) => !error.retryable);
});

test("HTTP body validation enforces JSON, size bounds, and feed schema before acceptance", async () => {
  await assert.rejects(readPricingResponse(response("html", 200, { "content-type": "text/html" }), source), /expected_json/);
  await assert.rejects(readPricingResponse(response("not-json"), source), /invalid_json/);
  await assert.rejects(readPricingResponse(response(Buffer.alloc(2 * 1024 * 1024 + 1)), source), /response_too_large/);
  const rows = await readPricingResponse(response({ schema_version: 1, complete: true, items: [item] }), source);
  assert.equal(rows[0].external_id, "sku");
});
