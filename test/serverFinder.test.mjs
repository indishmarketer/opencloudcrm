import test from "node:test";
import assert from "node:assert/strict";
import { defaultFilters, finderSchema, encodeFinderState, decodeFinderState } from "../src/lib/servers/finder.ts";
import { estimateOffer, moneyUnits, decimalMoney } from "../src/lib/servers/pricing.ts";
import { searchOffers, observedAvailability } from "../src/lib/servers/matching.ts";
import { parseServerSearch } from "../src/lib/servers/search.ts";
import { makeOffer, FIXED_NOW } from "./fixtures/serverFinder.mjs";

test("monthly bills remain monthly, chosen extras and setup are added exactly once", () => {
  const estimate = estimateOffer(makeOffer({ pricing: { setup_fee: "5" } }), { ...defaultFilters(), hours: 10, extraStorageGb: 20, transferGb: 150, ipv4: true, backups: true });
  assert.equal(estimate.recurring, "15.5");
  assert.equal(estimate.monthly, "20.5");
  assert.equal(estimate.upfront, null); // Billing period alone does not establish payment timing.
  assert.equal(estimate.hourlyCompute, null);
  assert.equal(estimate.complete, true);
});

test("GPU scopes, caps, retained storage, and exact decimal rates stay distinct", () => {
  const offer = makeOffer({ plan: { category: "gpu", gpu_count: 4, gpu_model: "A100", vram_gb: 80 }, pricing: { amount: "0.123456", billing_unit: "hour", price_scope: "gpu", monthly_cap: "10" } });
  const estimate = estimateOffer(offer, { ...defaultFilters("gpu"), hours: 100, extraStorageGb: 100 });
  assert.equal(estimate.hourlyCompute, "0.493824");
  assert.equal(estimate.monthly, "50"); // 4 × cap + full-month storage
  const wholeInstance = estimateOffer({ ...offer, pricing: { ...offer.pricing, price_scope: "instance" } }, { ...defaultFilters("gpu"), hours: 100, extraStorageGb: 100 });
  assert.equal(wholeInstance.monthly, "20");
  assert.equal(estimateOffer({ ...offer, pricing: { ...offer.pricing, monthly_cap: null } }, { ...defaultFilters("gpu"), hours: 1 }).monthly, "0.493824");
  assert.equal(decimalMoney(moneyUnits("999999999999.999999") * BigInt(10000)), "9999999999999999.99");
});

test("committed monthly costs expose the full payment and keep renewal separate", () => {
  const offer = makeOffer({ pricing: { amount: "3", upfront_amount: "24", commitment_months: 12, renewal_amount: "6", setup_fee: "5" } });
  const estimate = estimateOffer(offer, { ...defaultFilters(), ipv4: true });
  assert.equal(estimate.monthly, "8");
  assert.equal(estimate.recurring, "3");
  assert.equal(estimate.upfront, "30");
  assert.equal(estimate.complete, true);
  assert.equal(offer.pricing.renewal_amount, "6");
});

test("unknown required costs are never silently free or confirmed within budget", () => {
  const partial = makeOffer({ pricing: { setup_fee: null, completeness: "partial" } });
  assert.equal(estimateOffer(partial, defaultFilters()).complete, false);
  const f = { ...defaultFilters(), currency: "USD", budget: "20" };
  assert.equal(searchOffers([partial], f, FIXED_NOW).total, 0);
  assert.equal(searchOffers([partial], defaultFilters(), FIXED_NOW).total, 1);
  assert.equal(estimateOffer(makeOffer(), { ...defaultFilters(), transferGb: 200 }).monthly, "11");
  assert.equal(estimateOffer(makeOffer({ pricing: { included_transfer_gb: null } }), { ...defaultFilters(), transferGb: 200 }).complete, false);
});

test("freshness, unknown hardware, interrupts and availability are independent eligibility checks", () => {
  const old = makeOffer({ id: 2, verified_at: new Date(FIXED_NOW - 8 * 86400000).toISOString() });
  const expired = makeOffer({ id: 3, verified_at: new Date(FIXED_NOW - 15 * 86400000).toISOString() });
  const spot = makeOffer({ id: 4, rental_type: "interruptible" });
  const unknown = makeOffer({ id: 5, plan: { ram_gb: null } });
  assert.equal(searchOffers([old, expired, spot], defaultFilters(), FIXED_NOW).total, 0);
  assert.equal(searchOffers([old, expired, spot], { ...defaultFilters(), includeStale: true, allowInterruptible: true }, FIXED_NOW).total, 2);
  assert.equal(searchOffers([old], { ...defaultFilters(), includeStale: true, currency: "USD", budget: "100" }, FIXED_NOW).total, 0);
  assert.equal(searchOffers([unknown], { ...defaultFilters(), minRam: 1 }, FIXED_NOW).total, 0);
  assert.equal(observedAvailability(makeOffer(), FIXED_NOW + 16 * 60000), "unknown");
  assert.equal(searchOffers([makeOffer()], { ...defaultFilters(), availableOnly: true }, FIXED_NOW + 16 * 60000).total, 0);
  assert.equal(searchOffers([makeOffer({ availability: "unavailable" })], defaultFilters(), FIXED_NOW).total, 0);
});

test("currencies stay separate, GPU memory is per device, and pagination is stable", () => {
  const offers = Array.from({ length: 30 }, (_, index) => makeOffer({ id: index + 1 }));
  assert.equal(searchOffers(offers, defaultFilters(), FIXED_NOW).results.length, 25);
  assert.deepEqual(searchOffers(offers, { ...defaultFilters(), page: 2 }, FIXED_NOW).results.map((m) => m.offer.id), [26, 27, 28, 29, 30]);
  const gpu = makeOffer({ plan: { category: "gpu", gpu_count: 4, vram_gb: 24, gpu_model: "RTX 4090" } });
  assert.equal(searchOffers([gpu], { ...defaultFilters(), minVram: 80 }, FIXED_NOW).total, 0);
  assert.equal(searchOffers([makeOffer({ pricing: { currency: "EUR", amount: "1" } })], { ...defaultFilters(), currency: "USD", budget: "100" }, FIXED_NOW).total, 0);
  const grouped = searchOffers([makeOffer({ id: 2, pricing: { currency: "USD", amount: "1" } }), makeOffer({ id: 1, pricing: { currency: "EUR", amount: "100" } })], defaultFilters(), FIXED_NOW);
  assert.deepEqual(grouped.results.map((m) => m.estimate.currency), ["EUR", "USD"]);
});

test("phrase search extracts visible requirements and does not guess ambiguous budgets or memory", () => {
  const facets = { providers: [], regions: ["Frankfurt"], currencies: ["USD"], gpuModels: ["RTX 4090"] };
  const parsed = parseServerSearch("VPS under USD 20/month with 8 GB RAM Europe", facets);
  assert.deepEqual(parsed.patch, { category: "vps", currency: "USD", budget: "20", budgetBasis: "month", minRam: 8, region: "@europe", minVram: 0, minGpuCount: 0, gpuModel: "" });
  assert.equal(parsed.text, "");
  const gpu = parseServerSearch("RTX 4090 under $1/hour", facets);
  assert.equal(gpu.patch.gpuModel, "RTX 4090");
  assert.equal(gpu.patch.budgetBasis, "hour");
  const ambiguous = parseServerSearch("under 20 with 24 GB", facets);
  assert.equal(ambiguous.patch.budget, undefined);
  assert.equal(ambiguous.patch.minRam, undefined);
  assert.equal(ambiguous.notices.length, 2);
});

test("share links restore bounded typed state and reject unknown or hostile fields", () => {
  const filters = { ...defaultFilters("gpu"), hours: 10, minVram: 24 };
  assert.deepEqual(decodeFinderState(encodeFinderState(filters, [2, 3])), { filters, ids: [2, 3] });
  assert.throws(() => decodeFinderState("#" + "x".repeat(12001)));
  assert.throws(() => decodeFinderState("#bad-json"));
  assert.equal(finderSchema.safeParse({ currency: "", budget: "10" }).success, false);
  assert.equal(finderSchema.safeParse({ hours: -1 }).success, false);
  assert.equal(finderSchema.safeParse({ extraStorageGb: 0.0001 }).success, false);
  assert.equal(finderSchema.safeParse({ sql: "DROP TABLE server_offers" }).success, false);
});
