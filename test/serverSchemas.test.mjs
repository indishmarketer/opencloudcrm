import test from "node:test";
import assert from "node:assert/strict";
import {
  providerSchema, planSchema, offerSchema, pricingSchema, publicUrlSchema,
  priceFreshness, serverSlug,
} from "../src/lib/servers/schemas.ts";

export const providerDraft = {
  name: "Example Cloud", slug: "example-cloud", website_url: "", affiliate_url: "",
  affiliate_approved: false, description: "", status: "draft",
};
export const planDraft = {
  provider_id: 1, name: "Small VPS", slug: "small-vps", category: "vps", description: "",
  vcpu: "", ram_gb: "", storage_gb: "", storage_type: "unknown", architecture: "unknown",
  cpu_allocation: "unknown", management: "unknown", gpu_model: "", gpu_count: "", vram_gb: "", status: "draft",
};
export const basePricing = {
  schema_version: 1, currency: "USD", amount: "0.123456", billing_unit: "hour", price_scope: "instance",
  renewal_amount: null, upfront_amount: null, commitment_months: null, monthly_cap: null,
  setup_fee: null, storage_gb_month: null, transfer_gb: null, ipv4_month: null, backup_month: null,
  included_transfer_gb: null, tax_basis: "unknown", completeness: "partial", notes: "",
};
export const offerDraft = {
  plan_id: 1, name: "Frankfurt hourly", region: "Frankfurt", country_code: "DE", rental_type: "on_demand",
  availability: "unknown", status: "draft", pricing: basePricing,
  source_url: "", source_note: "", verify_now: false, verification_note: "",
};

test("drafts accept incomplete provider and hardware information without inventing values", () => {
  assert.equal(providerSchema.parse(providerDraft).affiliate_url, null);
  const plan = planSchema.parse(planDraft);
  assert.equal(plan.vcpu, null);
  assert.equal(plan.ram_gb, null);
  assert.equal(plan.gpu_count, null);
  const offer = offerSchema.parse({ ...offerDraft, pricing: { ...basePricing, amount: "" } });
  assert.equal(offer.pricing.amount, null);
  assert.equal(offer.pricing.setup_fee, null);
});

test("publication requires affiliate details and complete hardware for the category", () => {
  assert.equal(providerSchema.safeParse({ ...providerDraft, status: "published" }).success, false);
  assert.equal(planSchema.safeParse({ ...planDraft, status: "published" }).success, false);
  assert.equal(planSchema.safeParse({ ...planDraft, vcpu: 2, ram_gb: 8, storage_gb: 80, status: "published" }).success, true);
  assert.equal(planSchema.safeParse({ ...planDraft, category: "gpu", vcpu: 2, ram_gb: 8, storage_gb: 80, status: "published" }).success, false);
  assert.equal(planSchema.safeParse({ ...planDraft, gpu_count: 1 }).success, false);
});

test("money preserves precision and rejects unsupported representations", () => {
  assert.equal(pricingSchema.parse(basePricing).amount, "0.123456");
  assert.equal(pricingSchema.parse({ ...basePricing, amount: "0" }).amount, "0");
  for (const amount of ["-1", "1e3", "NaN", "Infinity", "0.1234567", "1000000000000", 0.1]) {
    assert.equal(pricingSchema.safeParse({ ...basePricing, amount }).success, false, String(amount));
  }
  assert.equal(pricingSchema.safeParse({ ...basePricing, billing_unit: "month", monthly_cap: "10" }).success, false);
});

test("verification requires a source, price, and explanation", () => {
  assert.equal(offerSchema.safeParse({ ...offerDraft, verify_now: true }).success, false);
  assert.equal(offerSchema.safeParse({ ...offerDraft, verify_now: true, source_url: "https://example.com/prices", verification_note: "Checked the hourly rate and currency." }).success, true);
  assert.equal(offerSchema.safeParse({ ...offerDraft, verify_now: true, source_url: "https://example.com/prices", verification_note: "Checked", pricing: { ...basePricing, amount: null } }).success, false);
});

test("complete billing cannot conceal unknown extra charges", () => {
  assert.equal(pricingSchema.safeParse({ ...basePricing, completeness: "complete" }).success, false);
  const complete = { ...basePricing, completeness: "complete", tax_basis: "excluded", setup_fee: "0", storage_gb_month: "0", transfer_gb: "0", ipv4_month: "0", backup_month: "0" };
  assert.equal(pricingSchema.safeParse(complete).success, true);
  assert.equal(pricingSchema.safeParse({ ...complete, commitment_months: 12 }).success, false);
});

test("only public HTTPS destinations are accepted and unknown fields cannot become SQL columns", () => {
  for (const url of ["javascript:alert(1)", "http://example.com", "https://user:pass@example.com", "https://localhost", "https://127.0.0.1", "https://[::1]", "https://app.internal"]) {
    assert.equal(publicUrlSchema.safeParse(url).success, false, url);
  }
  assert.equal(publicUrlSchema.parse("https://example.com/ref?code=123"), "https://example.com/ref?code=123");
  assert.equal(providerSchema.safeParse({ ...providerDraft, "name = NULL": "attack" }).success, false);
  assert.equal(planSchema.safeParse({ ...planDraft, vcpu: -1 }).success, false);
  assert.equal(planSchema.safeParse({ ...planDraft, vcpu: true }).success, false);
  assert.equal(pricingSchema.parse({ ...basePricing, included_transfer_gb: "   " }).included_transfer_gb, null);
  assert.equal(planSchema.safeParse({ ...planDraft, gpu_count: 1.5, category: "gpu" }).success, false);
});

test("manual freshness boundaries are based on actual verification time", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const ago = (days) => new Date(now - days * 86400000).toISOString();
  assert.equal(priceFreshness(null, now), "unverified");
  assert.equal(priceFreshness("bad timestamp", now), "unverified");
  assert.equal(priceFreshness(ago(-1), now), "unverified");
  assert.equal(priceFreshness(ago(7), now), "fresh");
  assert.equal(priceFreshness(ago(8), now), "stale");
  assert.equal(priceFreshness(ago(14), now), "stale");
  assert.equal(priceFreshness(ago(15), now), "expired");
  assert.equal(serverSlug(" Example GPU / Pro "), "example-gpu-pro");
});
