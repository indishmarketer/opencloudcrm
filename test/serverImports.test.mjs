import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { providerSchema, planSchema, offerSchema, priceFreshness } from "../src/lib/servers/schemas.ts";
import { sourceSchema } from "../src/lib/servers/importSchemas.ts";
import { makeOffer } from "./fixtures/serverFinder.mjs";

const db = new PGlite();
const query = async (sql, params) => { const r = await db.query(sql, params); return { rows: r.rows, rowCount: r.affectedRows || r.rows.length }; };
globalThis._pgPool = { query, on() {}, async connect() { return { query, release() {} }; } };
const { saveServerRecord, getServerCatalog } = await import("../src/lib/servers/catalog.ts");
const { savePriceSource, saveImportLink, enqueuePriceImport, getImportDashboard } = await import("../src/lib/servers/importAdmin.ts");
const { dispatchPriceImports, queueDuePriceImports, claimPriceImport, finishPriceImport, decideImportCandidate } = await import("../src/lib/servers/imports.ts");
const { sweepServerImportAlerts } = await import("../src/lib/servers/importAlerts.ts");
const { ImportFailure } = await import("../src/lib/servers/adapters.ts");
const { getPublicOffers } = await import("../src/lib/servers/publicCatalog.ts");
const { POST: cron } = await import("../src/app/api/cron/server-pricing/route.ts");
before(async () => {
  for (const file of ["238_server_catalog.sql", "239_server_pricing_imports.sql", "240_server_catalog_content.sql", "241_server_provider_logo_reference.sql", "242_server_directory_editorial.sql", "243_server_directory_ai.sql"]) await db.exec(await fs.readFile(new URL(`../scripts/migrations/${file}`, import.meta.url), "utf8"));
  await db.exec("CREATE TABLE system_alerts(id BIGSERIAL PRIMARY KEY, kind TEXT, dedupe_key TEXT UNIQUE, severity TEXT, title TEXT, detail TEXT, link TEXT, emailed_at TIMESTAMPTZ, resolved_at TIMESTAMPTZ, resolved_by TEXT)");
});
after(async () => { await db.close(); delete globalThis._pgPool; });
const actor = "owner@example.com";
const save = (entity, data, id = null, version) => saveServerRecord({ entity, data, id, version, actor, isOwner: true });
let serial = 0;
async function fixture(auto = false) {
  const n = ++serial;
  const provider = await save("providers", providerSchema.parse({ name: `Cloud ${n}`, slug: `cloud-${n}`, url: "https://example.com/ref", affiliate_approved: true, description: "", status: "published" }));
  const base = makeOffer();
  const planData = planSchema.parse({ ...base.plan, provider_id: provider.id, status: "published" });
  const plan = await save("plans", planData);
  const offerData = offerSchema.parse({ plan_id: plan.id, name: "Frankfurt", region: "Frankfurt", country_code: "DE", rental_type: "on_demand", availability: "unknown", status: "published", pricing: base.pricing, source_url: "https://example.com/pricing", source_note: "Manual", verify_now: true, verification_note: "Manual price check" });
  const offer = await save("offers", offerData);
  const sourceData = sourceSchema.parse({ provider_id: provider.id, name: `Feed ${n}`, adapter: "normalized_json", endpoint_url: "https://pricing.example.com/feed", pricing_url: "https://example.com/pricing", credential_env: "", auth_header: "bearer", adapter_config: {}, enabled: true, auto_apply: auto, notify_email: false, interval_minutes: 15, fresh_minutes: 30, expiry_minutes: 120, max_change_percent: 20 });
  const source = await savePriceSource(sourceData, actor, null);
  await saveImportLink({ source_id: source.id, external_id: `sku-${n}`, offer_id: offer.id, enabled: true, auto_update: auto }, actor);
  const { provider_id: _provider, name: _name, slug: _slug, description: _description, status: _status, search_keywords: _keywords, content: _content, ...hardware } = planData;
  const item = { external_id: `sku-${n}`, pricing: { ...base.pricing, amount: "11" }, identity: { ...hardware, region: "Frankfurt", country_code: "DE", rental_type: "on_demand" }, availability: "available" };
  return { source, sourceData, offer, offerData, item };
}
const current = async (id) => (await getServerCatalog()).offers.find((o) => o.id === id);
const candidates = async (sourceId) => (await db.query("SELECT * FROM server_import_candidates WHERE source_id = $1 ORDER BY id DESC", [sourceId])).rows;
const due = (sourceId) => db.query("UPDATE server_price_sources SET next_run_at = now() WHERE id = $1", [sourceId]);

test("scheduled imports stage review, preserve manual prices, and accept only the captured observation", async () => {
  const f = await fixture();
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [f.item] });
  assert.equal((await current(f.offer.id)).pricing.amount, "10");
  const proposed = (await candidates(f.source.id))[0];
  assert.equal(proposed.status, "pending");
  assert.ok(proposed.reasons.some((reason) => reason.includes("Manual pricing")));
  await decideImportCandidate(String(proposed.id), "approve", "Checked the source and all billing fields", actor);
  const accepted = await current(f.offer.id);
  assert.equal(accepted.pricing.amount, "11");
  assert.equal(accepted.origin, "import");
  assert.equal(priceFreshness(accepted.verified_at, Date.now() + 31 * 60000, accepted), "stale");
  assert.equal(priceFreshness(accepted.verified_at, Date.now() + 121 * 60000, accepted), "expired");
  assert.equal(new Date(accepted.verified_at).getTime(), new Date(proposed.fetched_at).getTime());
  await assert.rejects(decideImportCandidate(String(proposed.id), "approve", "Duplicate", actor), /already/);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM server_price_observations WHERE offer_id = $1", [f.offer.id])).rows[0].n, 2);
  await enqueuePriceImport(f.source.id, true, actor);
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [{ ...f.item, pricing: { ...f.item.pricing, amount: "12" } }] });
  const preview = (await candidates(f.source.id))[0];
  await assert.rejects(decideImportCandidate(String(preview.id), "approve", "Check", actor), /Preview/);
  assert.equal((await current(f.offer.id)).pricing.amount, "11");
});

test("safe auto-apply requires identity and opt-ins; manual changes pause it and fence pending approvals", async () => {
  const f = await fixture(true);
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [f.item] });
  assert.equal((await current(f.offer.id)).pricing.amount, "11");
  let row = await current(f.offer.id);
  await save("offers", { ...f.offerData, pricing: { ...f.offerData.pricing, amount: "8" } }, f.offer.id, row.version);
  const link = (await db.query("SELECT * FROM server_offer_import_links WHERE offer_id = $1", [f.offer.id])).rows[0];
  assert.equal(link.auto_update, false);
  assert.ok(link.manual_paused_at);
  await due(f.source.id);
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [{ ...f.item, pricing: { ...f.item.pricing, amount: "9" } }] });
  assert.equal((await current(f.offer.id)).pricing.amount, "8");
  const proposal = (await candidates(f.source.id))[0];
  row = await current(f.offer.id);
  await save("offers", { ...f.offerData, pricing: { ...f.offerData.pricing, amount: "7" } }, f.offer.id, row.version);
  await assert.rejects(decideImportCandidate(String(proposal.id), "approve", "Conflicting proposal", actor), /manual price was retained/);
  assert.equal((await candidates(f.source.id))[0].status, "conflict");
  assert.equal((await current(f.offer.id)).pricing.amount, "7");
});

test("large rate changes, changed terms, and missing identities require review", async () => {
  const f = await fixture(true);
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [{ ...f.item, pricing: { ...f.item.pricing, amount: "100" } }] });
  assert.equal((await current(f.offer.id)).pricing.amount, "10");
  assert.ok((await candidates(f.source.id))[0].reasons.some((r) => r.includes("threshold")));
  await due(f.source.id);
  const { identity: _identity, ...withoutIdentity } = f.item;
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [{ ...withoutIdentity, pricing: { ...f.item.pricing, currency: "EUR" } }] });
  const rows = await candidates(f.source.id);
  assert.equal(rows[1].status, "superseded");
  assert.ok(rows[0].reasons.some((r) => r.includes("identity")));
  assert.ok(rows[0].reasons.some((r) => r.includes("Billing terms")));
  assert.equal((await current(f.offer.id)).pricing.currency, "USD");
});

test("HTTP retry failures retain prices, respect retry guidance, and alert once per recovered episode", async () => {
  const f = await fixture(true);
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await db.query("UPDATE server_import_runs SET next_attempt_at = now() WHERE source_id = $1 AND status = 'retry'", [f.source.id]);
    await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => { throw new ImportFailure("http_429", true, 900); } });
    const run = (await db.query("SELECT * FROM server_import_runs WHERE source_id = $1 ORDER BY id DESC LIMIT 1", [f.source.id])).rows[0];
    assert.equal(run.attempt_count, attempt);
    assert.equal(run.status, attempt < 3 ? "retry" : "failed");
    if (attempt < 3) assert.ok(new Date(run.next_attempt_at).getTime() > Date.now() + 890000);
  }
  assert.equal((await current(f.offer.id)).pricing.amount, "10");
  const alertCount = async () => (await db.query("SELECT count(*)::int AS n FROM system_alerts WHERE dedupe_key LIKE $1", [`server-pricing:failure:${f.source.id}:%`])).rows[0].n;
  assert.equal(await alertCount(), 1);
  await sweepServerImportAlerts(); assert.equal(await alertCount(), 1);
  await due(f.source.id); await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [f.item] });
  assert.ok((await db.query("SELECT resolved_at FROM system_alerts WHERE dedupe_key LIKE $1", [`server-pricing:failure:${f.source.id}:%`])).rows[0].resolved_at);
  await due(f.source.id); await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => { throw new ImportFailure("http_401"); } });
  assert.equal(await alertCount(), 2);
});

test("cancelled and expired lease owners cannot commit, and completing a run twice is idempotent", async () => {
  const f = await fixture(true);
  await queueDuePriceImports(); const first = await claimPriceImport();
  assert.equal(first.source_id, f.source.id);
  await db.query("UPDATE server_import_runs SET lease_expires_at = now() - interval '1 second' WHERE id = $1", [first.id]);
  const reclaimed = await claimPriceImport();
  assert.equal(reclaimed.id, first.id); assert.notEqual(reclaimed.lease_token, first.lease_token);
  assert.equal((await finishPriceImport(first, [f.item], new Date())).outcome, "discarded");
  assert.equal((await finishPriceImport(reclaimed, [f.item], new Date())).applied, 1);
  assert.equal((await finishPriceImport(reclaimed, [f.item], new Date())).outcome, "discarded");
  await due(f.source.id); await queueDuePriceImports(); const old = await claimPriceImport();
  const source = (await db.query("SELECT * FROM server_price_sources WHERE id = $1", [f.source.id])).rows[0];
  await savePriceSource({ ...f.sourceData, enabled: false }, actor, f.source.id, source.version);
  assert.equal((await finishPriceImport(old, [f.item], new Date())).outcome, "discarded");
});

test("empty feeds never retire offers; missing offers need two complete snapshots and explicit approval", async () => {
  const f = await fixture();
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [] });
  assert.equal((await db.query("SELECT missing_count FROM server_offer_import_links WHERE offer_id = $1", [f.offer.id])).rows[0].missing_count, 0);
  const another = { ...f.item, external_id: "another-external-sku" };
  await due(f.source.id); await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [another] });
  assert.equal((await candidates(f.source.id)).filter((c) => c.kind === "missing").length, 0);
  await due(f.source.id); await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [another] });
  const missing = (await candidates(f.source.id)).find((c) => c.kind === "missing");
  assert.ok(missing);
  assert.equal((await current(f.offer.id)).availability, "unknown");
  await decideImportCandidate(String(missing.id), "approve", "Confirmed SKU was removed in two complete snapshots", actor);
  assert.equal((await current(f.offer.id)).availability, "unavailable");
  assert.equal((await current(f.offer.id)).pricing.amount, "10");
});

test("expired imported prices disappear on their policy deadline; heartbeat alerts deduplicate and recover", async () => {
  const f = await fixture(true);
  await dispatchPriceImports({ maxRuns: 1, fetchSnapshot: async () => [f.item] });
  await db.query("UPDATE server_price_observations SET verified_at = now() - interval '3 hours', fresh_until = now() - interval '2 hours', expires_at = now() - interval '1 hour' WHERE offer_id = $1 AND origin = 'import'", [f.offer.id]);
  assert.equal((await getPublicOffers()).some((o) => o.id === f.offer.id), false);
  await db.query("UPDATE server_import_scheduler_state SET last_tick_at = now() - interval '20 minutes'");
  await sweepServerImportAlerts(); await sweepServerImportAlerts();
  const key = `server-pricing:scheduler:${f.source.id}:1`;
  assert.equal((await db.query("SELECT count(*)::int AS n FROM system_alerts WHERE dedupe_key = $1", [key])).rows[0].n, 1);
  await db.query("UPDATE server_import_scheduler_state SET last_tick_at = now()"); await sweepServerImportAlerts();
  assert.ok((await db.query("SELECT resolved_at FROM system_alerts WHERE dedupe_key = $1", [key])).rows[0].resolved_at);
  const dashboard = await getImportDashboard();
  assert.ok(dashboard.last_tick_at); assert.ok(dashboard.sources.length);
});

test("scheduled endpoint refuses missing or incorrect credentials before dispatch", async () => {
  const previous = process.env.CRON_SECRET; process.env.CRON_SECRET = "test-pricing-cron";
  try {
    assert.equal((await cron(new Request("https://example.com/api/cron/server-pricing", { method: "POST" }))).status, 401);
    assert.equal((await cron(new Request("https://example.com/api/cron/server-pricing", { method: "POST", headers: { authorization: "Bearer wrong" } }))).status, 401);
  } finally { if (previous === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = previous; }
});
