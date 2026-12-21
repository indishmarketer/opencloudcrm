import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { providerSchema, planSchema, offerSchema } from "../src/lib/servers/schemas.ts";
import { defaultFilters } from "../src/lib/servers/finder.ts";
import { makeOffer } from "./fixtures/serverFinder.mjs";

const db = new PGlite();
const query = async (sql, params) => { const result = await db.query(sql, params); return { rows: result.rows, rowCount: result.affectedRows || result.rows.length }; };
globalThis._pgPool = { query, on() {}, async connect() { return { query, release() {} }; } };
const { saveServerRecord } = await import("../src/lib/servers/catalog.ts");
const { getPublicOffers, findPublicServers, comparePublicServers, getAffiliateDestination, getPublicProvider, getPublicPlan } = await import("../src/lib/servers/publicCatalog.ts");
const { GET: offersRoute } = await import("../src/app/api/servers/offers/route.ts");
const { POST: compareRoute } = await import("../src/app/api/servers/compare/route.ts");
const { GET: redirectRoute } = await import("../src/app/servers/go/[id]/route.ts");

before(async () => {
  await db.exec(await fs.readFile(new URL("../scripts/migrations/238_server_catalog.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/239_server_pricing_imports.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/240_server_catalog_content.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/241_server_provider_logo_reference.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/242_server_directory_editorial.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/243_server_directory_ai.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/245_server_product_destinations.sql", import.meta.url), "utf8"));
  await db.exec("CREATE TABLE rate_limits (key TEXT PRIMARY KEY, window_start TIMESTAMPTZ NOT NULL, count INTEGER NOT NULL)");
});
after(async () => { await db.close(); delete globalThis._pgPool; });
const save = (entity, data, id = null, version) => saveServerRecord({ entity, data, id, version, actor: "private-admin@example.com", isOwner: true });

test("published manual catalog feeds public search without exposing private admin fields", async () => {
  const provider = providerSchema.parse({ name: "Fixture Cloud", slug: "fixture-cloud", url: "https://example.com/ref?secret-affiliate=123", affiliate_approved: true, description: "Original provider details", status: "published" });
  const p = await save("providers", provider);
  const spec = { provider_id: p.id, name: "Small VPS", slug: "small-vps", category: "vps", description: "A simple application server", vcpu: 2, ram_gb: 8, storage_gb: 80, storage_type: "nvme", architecture: "x86_64", cpu_allocation: "shared", management: "self_managed", gpu_model: null, gpu_count: null, vram_gb: null, status: "published" };
  const plan = await save("plans", planSchema.parse(spec));
  const rawOffer = { plan_id: plan.id, name: "Frankfurt", region: "Frankfurt", country_code: "DE", rental_type: "on_demand", availability: "available", status: "published", pricing: makeOffer().pricing, source_url: "https://example.com/pricing", source_note: "Private sourcing notes", verify_now: true, verification_note: "Private reviewer comments" };
  const offer = await save("offers", offerSchema.parse(rawOffer));
  await save("offers", offerSchema.parse({ ...rawOffer, name: "Draft secret", status: "draft" }));
  const publicOffers = await getPublicOffers();
  assert.equal(publicOffers.length, 1);
  assert.equal(publicOffers[0].plan.ram_gb, 8);
  const serialized = JSON.stringify(publicOffers);
  for (const secret of ["private-admin", "secret-affiliate", "Private sourcing", "Private reviewer", "Draft secret", "verified_by", "source_note"]) assert.equal(serialized.includes(secret), false, secret);
  assert.equal((await findPublicServers({ ...defaultFilters(), budget: "20", currency: "USD" })).total, 1);
  assert.equal((await getPublicProvider("fixture-cloud")).name, "Fixture Cloud");
  assert.equal((await getPublicPlan("fixture-cloud", "small-vps")).name, "Small VPS");

  const response = await offersRoute(new Request("https://site.example/api/servers/offers?filters=" + encodeURIComponent(JSON.stringify(defaultFilters()))));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).results.length, 1);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const bad = await offersRoute(new Request("https://site.example/api/servers/offers?filters=" + encodeURIComponent('{"budget":"20"}')));
  assert.equal(bad.status, 400);
  const compared = await compareRoute(new Request("https://site.example/api/servers/compare", { method: "POST", body: JSON.stringify({ ids: [offer.id, 99999], filters: defaultFilters() }) }));
  assert.equal(compared.status, 200);
  assert.deepEqual((await compared.json()).missing, [99999]);
  const tooMany = await compareRoute(new Request("https://site.example/api/servers/compare", { method: "POST", body: JSON.stringify({ ids: [1, 2, 3, 4, 5], filters: defaultFilters() }) }));
  assert.equal(tooMany.status, 400);
  const redirect = await redirectRoute(new Request(`https://site.example/servers/go/${offer.id}?url=https://evil.example`), { params: Promise.resolve({ id: String(offer.id) }) });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("location"), provider.url);

  await db.query("UPDATE server_price_observations SET verified_at = now() - interval '8 days' WHERE offer_id = $1", [offer.id]);
  assert.equal((await findPublicServers(defaultFilters())).total, 0);
  assert.equal((await findPublicServers({ ...defaultFilters(), includeStale: true })).total, 1);
  await db.query("UPDATE server_price_observations SET verified_at = now() - interval '15 days' WHERE offer_id = $1", [offer.id]);
  assert.equal((await getPublicOffers()).length, 0);
  assert.equal(await getAffiliateDestination(offer.id), null);
  assert.deepEqual((await comparePublicServers([offer.id], defaultFilters())).missing, [offer.id]);

  await db.query("UPDATE server_price_observations SET verified_at = now() WHERE offer_id = $1", [offer.id]);
  await save("providers", { ...provider, status: "draft", affiliate_approved: false }, p.id, 1);
  assert.equal((await getPublicOffers()).length, 0);
  assert.equal(await getPublicProvider("fixture-cloud"), null);
  assert.equal(await getPublicPlan("fixture-cloud", "small-vps"), null);
  assert.equal(await getAffiliateDestination(offer.id), null);

  await db.query("UPDATE server_providers SET status = 'published', affiliate_approved = true WHERE id = $1", [p.id]);
  await db.query("UPDATE server_plans SET status = 'draft' WHERE id = $1", [plan.id]);
  assert.equal((await getPublicOffers()).length, 0);
  assert.equal(await getPublicPlan("fixture-cloud", "small-vps"), null);
  assert.equal(await getAffiliateDestination(offer.id), null);
  await db.query("UPDATE server_plans SET status = 'published' WHERE id = $1", [plan.id]);
  await db.query("UPDATE server_offers SET status = 'archived' WHERE id = $1", [offer.id]);
  const withdrawn = await redirectRoute(new Request(`https://site.example/servers/go/${offer.id}`), { params: Promise.resolve({ id: String(offer.id) }) });
  assert.equal(withdrawn.status, 404);
  await db.query("UPDATE rate_limits SET count = 120, window_start = now()");
  const limited = await offersRoute(new Request("https://site.example/api/servers/offers"));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "60");
});
