import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { providerSchema, planSchema, offerSchema } from "../src/lib/servers/schemas.ts";

const db = new PGlite();
const query = async (sql, params) => {
  const result = await db.query(sql, params);
  return { rows: result.rows, rowCount: result.affectedRows || result.rows.length };
};
// Exercise the application's transaction/query code against isolated PostgreSQL.
globalThis._pgPool = { query, on() {}, async connect() { return { query, release() {} }; } };
const { saveServerRecord, getServerCatalog, getServerHistory } = await import("../src/lib/servers/catalog.ts");
before(async () => { await db.exec(await fs.readFile(new URL("../scripts/migrations/238_server_catalog.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/239_server_pricing_imports.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/240_server_catalog_content.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/241_server_provider_logo_reference.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/242_server_directory_editorial.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/243_server_directory_ai.sql", import.meta.url), "utf8"));
  await db.exec(await fs.readFile(new URL("../scripts/migrations/245_server_product_destinations.sql", import.meta.url), "utf8")); });
after(async () => { await db.close(); delete globalThis._pgPool; });

const actor = "owner@example.com";
const provider = providerSchema.parse({ name: "Example Cloud", slug: "example-cloud", url: "", affiliate_approved: false, description: "", status: "draft" });
const plan = (provider_id) => planSchema.parse({ provider_id, name: "Small VPS", slug: "small-vps", category: "vps", description: "", vcpu: 2, ram_gb: 8, storage_gb: 80, storage_type: "nvme", architecture: "x86_64", cpu_allocation: "shared", management: "self_managed", gpu_model: null, gpu_count: null, vram_gb: null, status: "draft" });
const offer = (plan_id) => offerSchema.parse({ plan_id, name: "Frankfurt", region: "Frankfurt", country_code: "DE", rental_type: "on_demand", availability: "unknown", status: "draft", source_url: "https://example.com/prices", source_note: "Official page", verify_now: false, verification_note: "", pricing: { schema_version: 1, currency: "USD", amount: "0.123456", billing_unit: "hour", price_scope: "instance", renewal_amount: null, upfront_amount: null, commitment_months: null, monthly_cap: null, setup_fee: null, storage_gb_month: null, transfer_gb: null, ipv4_month: null, backup_month: null, included_transfer_gb: null, tax_basis: "unknown", completeness: "partial", notes: "" } });
const save = (entity, data, id = null, version, isOwner = true) => saveServerRecord({ entity, data, id, version, actor, isOwner });

test("manual catalog lifecycle retains exact observations, protects publishing, and detects concurrent edits", async () => {
  const p = await save("providers", provider);
  const s = await save("plans", plan(p.id));
  const o = await save("offers", offer(s.id));
  let catalog = await getServerCatalog();
  assert.equal(catalog.providers[0].plan_count, 1);
  assert.equal(catalog.plans[0].ram_gb, 8);
  assert.equal(catalog.offers[0].pricing.amount, "0.123456");
  assert.equal(catalog.offers[0].verified_at, null);
  assert.equal((await getServerHistory("offers", o.id)).prices.length, 1);

  await assert.rejects(save("providers", { ...provider, affiliate_approved: true, url: "https://example.com/ref" }, p.id, 1, false), /Only the owner/);
  await assert.rejects(save("plans", { ...plan(p.id), status: "published" }, s.id, 1), /Publish the provider/);
  await save("providers", { ...provider, affiliate_approved: true, url: "https://example.com/ref", status: "published" }, p.id, 1);
  await assert.rejects(save("providers", provider, p.id, 1), /Someone changed/);
  await save("plans", { ...plan(p.id), status: "published" }, s.id, 1);
  await assert.rejects(save("offers", { ...offer(s.id), status: "published" }, o.id, 1), /verified within/);

  const checked = { ...offer(s.id), status: "published", verify_now: true, verification_note: "Checked hourly price, region, and billing terms." };
  await save("offers", checked, o.id, 1);
  catalog = await getServerCatalog();
  assert.ok(catalog.offers[0].verified_at);
  assert.equal(catalog.offers[0].verified_by, actor);
  assert.equal((await getServerHistory("offers", o.id)).prices.length, 2);

  // Editorial-only changes must preserve the actual verification time.
  const time = new Date(catalog.offers[0].verified_at).getTime();
  await save("offers", { ...offer(s.id), name: "Frankfurt offer", status: "published" }, o.id, 2);
  catalog = await getServerCatalog();
  assert.equal(new Date(catalog.offers[0].verified_at).getTime(), time);
  assert.equal((await getServerHistory("offers", o.id)).prices.length, 2);

  const changed = { ...offer(s.id), pricing: { ...offer(s.id).pricing, amount: "0.200001" } };
  await assert.rejects(save("offers", { ...changed, status: "published" }, o.id, 3), /verified within/);
  await save("offers", changed, o.id, 3);
  catalog = await getServerCatalog();
  assert.equal(catalog.offers[0].pricing.amount, "0.200001");
  assert.equal(catalog.offers[0].verified_at, null);
  const history = await getServerHistory("offers", o.id);
  assert.equal(history.prices.length, 3);
  assert.equal(history.prices[2].pricing.amount, "0.123456");
  assert.equal(history.events.length, 4);

  await assert.rejects(save("plans", { ...plan(p.id), category: "gpu" }, s.id, 2), /cannot switch/);
  await assert.rejects(save("offers", { ...changed, pricing: { ...changed.pricing, price_scope: "gpu" } }, o.id, 4), /GPU plan/);
  await assert.rejects(save("offers", { ...changed, plan_id: s.id + 100 }, o.id, 4), /plan cannot be changed/);

  await save("offers", { ...changed, status: "archived" }, o.id, 4);
  assert.equal((await getServerHistory("offers", o.id)).prices.length, 3);
  assert.equal((await getServerCatalog()).offers[0].status, "archived");
});

test("database constraints preserve relationships and reject invalid direct writes", async () => {
  await assert.rejects(db.query("INSERT INTO server_plans(provider_id, name, slug, category) VALUES (999999, 'Bad', 'bad', 'vps')"), /foreign key/i);
  await assert.rejects(db.query("INSERT INTO server_providers(name, slug, status) VALUES ('Bad', 'bad', 'published')"), /check constraint/i);
  await assert.rejects(db.query("UPDATE server_plans SET ram_gb = -1"), /check constraint/i);
  await assert.rejects(db.query("INSERT INTO server_price_observations(offer_id, pricing) SELECT id, '{}'::jsonb FROM server_offers LIMIT 1"), /check constraint/i);
  const another = await save("offers", { ...offer((await getServerCatalog()).plans[0].id), name: "Second offer" });
  await assert.rejects(db.query("UPDATE server_offers SET current_price_id = (SELECT current_price_id FROM server_offers WHERE id <> $1 LIMIT 1) WHERE id = $1", [another.id]), /foreign key/i);
});
