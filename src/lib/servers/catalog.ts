import type { PoolClient } from "pg";
import { sanitizeBlogHtml } from "@/lib/sanitizeBlogHtml";
import { pool, withTransaction } from "@/lib/db";
import {
  priceFreshness, type Catalog, type ServerEntity, type ProviderInput,
  type PlanInput, type OfferInput,
} from "@/lib/servers/schemas";

export class CatalogError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export async function getServerCatalog(): Promise<Catalog> {
  const [providers, plans, offers] = await Promise.all([
    pool.query(`SELECT p.*, (SELECT count(*)::int FROM server_plans x WHERE x.provider_id = p.id) AS plan_count
      FROM server_providers p ORDER BY p.name, p.id LIMIT 1000`),
    pool.query(`SELECT p.*, p.ram_gb::float8 AS ram_gb, p.storage_gb::float8 AS storage_gb,
      p.vram_gb::float8 AS vram_gb, v.name AS provider_name,
      (SELECT count(*)::int FROM server_offers x WHERE x.plan_id = p.id) AS offer_count
      FROM server_plans p JOIN server_providers v ON v.id = p.provider_id ORDER BY v.name, p.name, p.id LIMIT 1000`),
    pool.query(`SELECT o.*, p.name AS plan_name, p.category, v.name AS provider_name,
      b.pricing, b.source_url, coalesce(b.source_note, '') AS source_note,
      b.verified_at, b.verified_by, coalesce(b.verification_note, '') AS verification_note,
      to_jsonb(b)->>'fresh_until' AS fresh_until, to_jsonb(b)->>'expires_at' AS expires_at, coalesce(to_jsonb(b)->>'origin', 'manual') AS origin
      FROM server_offers o JOIN server_plans p ON p.id = o.plan_id
      JOIN server_providers v ON v.id = p.provider_id
      LEFT JOIN server_price_observations b ON b.id = o.current_price_id
      ORDER BY o.updated_at DESC, o.id DESC LIMIT 1000`),
  ]);
  return { providers: providers.rows.map(({ website_url: _website, affiliate_url, ...provider }) => ({ ...provider, url: affiliate_url, logo_url: provider.logo_url ?? null })), plans: plans.rows, offers: offers.rows };
}

const TABLES = { providers: "server_providers", plans: "server_plans", offers: "server_offers" } as const;

export async function getServerHistory(entity: ServerEntity, id: number) {
  const exists = await pool.query(`SELECT id FROM ${TABLES[entity]} WHERE id = $1`, [id]);
  if (!exists.rowCount) throw new CatalogError("This record no longer exists.", 404);
  const events = await pool.query(`SELECT id, actor_email, action, before_data, after_data, created_at
    FROM server_audit_events WHERE entity_type = $1 AND entity_id = $2 ORDER BY id DESC LIMIT 30`, [entity, id]);
  const prices = entity === "offers" ? await pool.query(`SELECT * FROM server_price_observations
    WHERE offer_id = $1 ORDER BY id DESC LIMIT 30`, [id]) : null;
  return { events: events.rows, prices: prices?.rows ?? [] };
}

async function writeRow(client: PoolClient, entity: ServerEntity, id: number | null, data: Record<string, unknown>) {
  // Keys come only from validated schemas or fixed internal fields, never raw JSON.
  const columns = Object.keys(data);
  const values = Object.values(data);
  if (id !== null) {
    return (await client.query(`UPDATE ${TABLES[entity]} SET ${columns.map((key, i) => `${key} = $${i + 1}`).join(", ")},
      version = version + 1, updated_at = now() WHERE id = $${values.length + 1} RETURNING *`, [...values, id])).rows[0];
  }
  return (await client.query(`INSERT INTO ${TABLES[entity]} (${columns.join(", ")})
    VALUES (${values.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`, values)).rows[0];
}

export async function saveServerRecord(args: {
  entity: ServerEntity; id: number | null; version?: number;
  data: ProviderInput | PlanInput | OfferInput; actor: string; isOwner: boolean;
}) {
  const { entity, id, data, actor, isOwner } = args;
  return withTransaction(async (client) => {
    // Manual catalog mutations are rare. One transaction lock also serializes parent
    // publication changes against child preflights; versions still detect stale edits.
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const before = id === null ? null : (await client.query(`SELECT * FROM ${TABLES[entity]} WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (id !== null && !before) throw new CatalogError("This record no longer exists.", 404);
    if (before && before.version !== args.version) throw new CatalogError("Someone changed this record. Close the editor, reload the catalog, and try again.", 409);

    let after;
    let action = id === null ? "created" : "updated";
    if (entity === "providers") {
      const value = data as ProviderInput;
      if (!isOwner && (value.url !== (before?.affiliate_url ?? null) || value.affiliate_approved !== (before?.affiliate_approved ?? false))) {
        throw new CatalogError("Only the owner can change affiliate approval or destinations.", 403);
      }
      const { url, ...fields } = value;
      fields.content = { ...fields.content, article_html: sanitizeBlogHtml(fields.content.article_html) };
      // Legacy columns mirror one destination during rolling upgrades.
      // The console, API, and MCP expose only `url`.
      after = await writeRow(client, entity, id, { ...fields, affiliate_url: url, website_url: url });
    } else if (entity === "plans") {
      const value = data as PlanInput;
      if (!isOwner && value.url !== (before?.url ?? null)) throw new CatalogError("Only the owner can change product destinations.", 403);
      if (before && before.provider_id !== value.provider_id) throw new CatalogError("A plan's provider cannot be changed. Create a new plan instead.");
      const parent = (await client.query("SELECT * FROM server_providers WHERE id = $1", [value.provider_id])).rows[0];
      if (!parent) throw new CatalogError("Choose an existing provider.");
      if (value.status === "published" && parent.status !== "published") throw new CatalogError("Publish the provider before publishing its plan.");
      if (before && before.category !== value.category) {
        const children = await client.query("SELECT 1 FROM server_offers WHERE plan_id = $1 LIMIT 1", [id]);
        if (children.rowCount) throw new CatalogError("A plan with offers cannot switch VPS/GPU category. Create a new plan instead.");
      }
      after = await writeRow(client, entity, id, { ...value, content: { ...value.content, article_html: sanitizeBlogHtml(value.content.article_html) } });
    } else {
      const value = data as OfferInput;
      if (before && before.plan_id !== value.plan_id) throw new CatalogError("An offer's plan cannot be changed. Create a new offer instead.");
      const plan = (await client.query(`SELECT p.*, v.status AS provider_status, v.affiliate_approved, v.affiliate_url
        FROM server_plans p JOIN server_providers v ON v.id = p.provider_id WHERE p.id = $1`, [value.plan_id])).rows[0];
      if (!plan) throw new CatalogError("Choose an existing plan.");
      if (value.pricing.price_scope === "gpu" && plan.category !== "gpu") throw new CatalogError("Per-GPU prices require a GPU plan.");
      const oldPrice = before?.current_price_id ? (await client.query("SELECT * FROM server_price_observations WHERE id = $1", [before.current_price_id])).rows[0] : null;
      const priceChanged = !oldPrice || !sameJson(oldPrice.pricing, value.pricing) || oldPrice.source_url !== value.source_url || oldPrice.source_note !== value.source_note;
      const verifiedAt = value.verify_now ? new Date().toISOString() : priceChanged ? null : oldPrice?.verified_at;
      if (value.status === "published") {
        if (plan.status !== "published" || plan.provider_status !== "published" || !plan.affiliate_approved || !plan.affiliate_url) throw new CatalogError("Publish an approved affiliate provider and its plan before publishing an offer.");
        const policy = !value.verify_now && !priceChanged && oldPrice ? { fresh_until: oldPrice.fresh_until ? new Date(oldPrice.fresh_until).toISOString() : null, expires_at: oldPrice.expires_at ? new Date(oldPrice.expires_at).toISOString() : null } : undefined;
        if (value.pricing.amount === null || !value.source_url || priceFreshness(verifiedAt ? new Date(verifiedAt).toISOString() : null, Date.now(), policy) !== "fresh") {
          throw new CatalogError("Publishing requires a base price and a source verified within its freshness window (7 days for manual pricing). Check the verification box and describe what you checked, or save as draft.");
        }
      }
      const { pricing, source_url, source_note, verify_now, verification_note, ...fields } = value;
      const availabilityChanged = !before || before.availability !== value.availability;
      after = await writeRow(client, entity, id, {
        ...fields,
        availability_checked_at: value.availability === "unknown" ? null : availabilityChanged ? new Date() : before.availability_checked_at,
      });
      if (priceChanged || verify_now) {
        const observation = await client.query(`INSERT INTO server_price_observations
          (offer_id, pricing, source_url, source_note, verified_at, verified_by, verification_note)
          VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7) RETURNING id`,
        [after.id, JSON.stringify(pricing), source_url, source_note, verify_now ? verifiedAt : null, verify_now ? actor : null, verify_now ? verification_note : ""]);
        after = (await client.query("UPDATE server_offers SET current_price_id = $2 WHERE id = $1 RETURNING *", [after.id, observation.rows[0].id])).rows[0];
        if (verify_now && id !== null) action = "verified";
      }
    }
    await client.query(`INSERT INTO server_audit_events (entity_type, entity_id, actor_email, action, before_data, after_data)
      VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`, [entity, after.id, actor, action, before ? JSON.stringify(before) : null, JSON.stringify(after)]);
    return { id: after.id, version: after.version };
  });
}

function sameJson(a: unknown, b: unknown): boolean {
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return a === b;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return Object.keys(x).length === Object.keys(y).length && Object.keys(x).every((key) => x[key] === y[key]);
}
