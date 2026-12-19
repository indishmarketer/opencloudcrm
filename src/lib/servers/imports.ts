import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool, withTransaction } from "@/lib/db";
import { CatalogError } from "@/lib/servers/catalog";
import { moneyUnits } from "@/lib/servers/pricing";
import { fetchPriceSnapshot, ImportFailure } from "@/lib/servers/adapters";
import { stableJson, snapshotSchema, type FeedItem, type PriceSource } from "@/lib/servers/importSchemas";
import { sweepServerImportAlerts } from "@/lib/servers/importAlerts";

export type ImportClaim = { id: string; source_id: number; source_version: number; preview: boolean; attempt_count: number; lease_token: string };
type OfferRecord = Record<string, unknown> & { id: number; version: number; provider_id: number; current_price_id: string | null; before_pricing: FeedItem["pricing"] | null; category: string };

async function getOffer(client: PoolClient, id: number): Promise<OfferRecord | null> {
  return (await client.query(`SELECT o.*, p.provider_id, p.category, p.vcpu, p.ram_gb::float8 AS ram_gb,
    p.storage_gb::float8 AS storage_gb, p.gpu_model, p.gpu_count, p.vram_gb::float8 AS vram_gb,
    p.storage_type, p.architecture, p.cpu_allocation, p.management, b.pricing AS before_pricing
    FROM server_offers o JOIN server_plans p ON p.id = o.plan_id
    LEFT JOIN server_price_observations b ON b.id = o.current_price_id WHERE o.id = $1`, [id])).rows[0] ?? null;
}

export function identityMatches(item: FeedItem, offer: Record<string, unknown>): boolean {
  return !!item.identity && Object.entries(item.identity).every(([key, value]) => offer[key] === value);
}

export function reviewReasons(source: Pick<PriceSource, "auto_apply" | "max_change_percent">, autoUpdate: boolean, item: FeedItem, offer: OfferRecord | null): string[] {
  const reasons: string[] = [];
  if (!offer) return ["External ID is not mapped to a catalog offer."];
  if (!source.auto_apply) reasons.push("Connection requires review.");
  if (!autoUpdate) reasons.push("Manual pricing is protected; automatic updates are not enabled for this offer.");
  if (!item.identity) reasons.push("Hardware and regional identity were not supplied.");
  else if (!identityMatches(item, offer)) reasons.push("Hardware, region, or rental identity differs from the catalog. Update the catalog before accepting this price.");
  const before = offer.before_pricing;
  if (!before || before.amount === null || item.pricing.amount === null) reasons.push("A previous and incoming base price are required for automatic updates.");
  else {
    if (stableJson({ ...before, amount: null }) !== stableJson({ ...item.pricing, amount: null })) reasons.push("Billing terms, currency, scope, or additional charges changed.");
    const old = moneyUnits(before.amount); const next = moneyUnits(item.pricing.amount);
    if ((old === BigInt(0)) !== (next === BigInt(0))) reasons.push("A transition to or from a zero price requires review.");
    else if (old > BigInt(0) && (next > old ? next - old : old - next) * BigInt(100) > old * BigInt(source.max_change_percent)) reasons.push("Base rate change exceeds the configured review threshold.");
  }
  return reasons;
}

async function applyCandidate(client: PoolClient, candidate: Record<string, unknown>, source: PriceSource, offer: OfferRecord, actor: string, note: string) {
  if (candidate.kind === "missing") {
    await client.query("UPDATE server_offers SET availability = 'unavailable', availability_checked_at = $2, version = version + 1, updated_at = now() WHERE id = $1", [offer.id, candidate.fetched_at]);
  } else {
    const item = candidate.payload as FeedItem;
    if (item.pricing.amount === null) throw new CatalogError("An incoming base price is required.");
    if (item.identity && !identityMatches(item, offer)) throw new CatalogError("The feed identity differs from this offer. Correct the catalog or mapping and run another import.");
    if (item.pricing.price_scope === "gpu" && offer.category !== "gpu") throw new CatalogError("A per-GPU price cannot be applied to a VPS plan.");
    const price = await client.query(`INSERT INTO server_price_observations
      (offer_id, pricing, source_url, source_note, verified_at, verified_by, verification_note,
       origin, import_source_id, import_run_id, fresh_until, expires_at)
      VALUES ($1,$2::jsonb,$3,'Imported provider snapshot',$4,$5,$6,'import',$7,$8,
        $4::timestamptz + ($9 * interval '1 minute'), $4::timestamptz + ($10 * interval '1 minute')) RETURNING id`,
    [offer.id, JSON.stringify(item.pricing), source.pricing_url, candidate.fetched_at, actor, note, source.id, candidate.run_id, source.fresh_minutes, source.expiry_minutes]);
    await client.query(`UPDATE server_offers SET current_price_id = $2, availability = $3,
      availability_checked_at = CASE WHEN $3 = 'unknown' THEN NULL ELSE $4::timestamptz END,
      version = version + 1, updated_at = now() WHERE id = $1`, [offer.id, price.rows[0].id, item.availability, candidate.fetched_at]);
  }
  await client.query("UPDATE server_import_candidates SET status = 'applied', decided_at = now(), decided_by = $2, decision_note = $3 WHERE id = $1", [candidate.id, actor, note]);
  const after = (await client.query("SELECT * FROM server_offers WHERE id = $1", [offer.id])).rows[0];
  await client.query(`INSERT INTO server_audit_events(entity_type, entity_id, actor_email, action, before_data, after_data)
    VALUES ('offers',$1,$2,'updated',$3::jsonb,$4::jsonb)`, [offer.id, actor, JSON.stringify({ version: offer.version, current_price_id: offer.current_price_id }), JSON.stringify(after)]);
}

export async function decideImportCandidate(id: string, decision: "approve" | "reject", note: string, actor: string) {
  const result = await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const candidate = (await client.query(`SELECT c.*, r.preview FROM server_import_candidates c JOIN server_import_runs r ON r.id = c.run_id WHERE c.id = $1 FOR UPDATE OF c`, [id])).rows[0];
    if (!candidate) throw new CatalogError("Review item not found.", 404);
    if (candidate.status !== "pending") throw new CatalogError("This review item has already been decided or superseded.", 409);
    if (decision === "reject") {
      await client.query("UPDATE server_import_candidates SET status = 'rejected', decided_at = now(), decided_by = $2, decision_note = $3 WHERE id = $1", [id, actor, note]);
      return { status: "rejected" };
    }
    const source = (await client.query("SELECT * FROM server_price_sources WHERE id = $1", [candidate.source_id])).rows[0] as PriceSource;
    if (candidate.preview) throw new CatalogError("Preview imports cannot change pricing. Enable the connection, map the offer, and queue a regular import.");
    if (!source.enabled || source.version !== candidate.source_version) throw new CatalogError("This connection is paused or changed. Run a new import before approval.", 409);
    if (Date.now() > new Date(candidate.fetched_at).getTime() + source.fresh_minutes * 60000) throw new CatalogError("This observation is too old to accept as fresh. Run another import.", 409);
    if (!candidate.offer_id) throw new CatalogError("Map this external ID to an offer, then run another import.");
    const link = (await client.query("SELECT * FROM server_offer_import_links WHERE source_id = $1 AND external_id = $2 AND enabled = true", [source.id, candidate.external_id])).rows[0];
    const offer = await getOffer(client, candidate.offer_id);
    if (!offer || offer.provider_id !== source.provider_id || !link || link.offer_id !== offer.id || offer.version !== candidate.base_version) {
      await client.query("UPDATE server_import_candidates SET status = 'conflict', decided_at = now(), decided_by = $2, decision_note = $3 WHERE id = $1", [id, actor, "Catalog or mapping changed after this proposal was staged."]);
      return { status: "conflict" };
    }
    await applyCandidate(client, candidate, source, offer, actor, note);
    return { status: "applied" };
  });
  if (result.status === "conflict") throw new CatalogError("The catalog or mapping changed. Your manual price was retained. Run a new import to review current values.", 409);
  return result;
}

export async function queueDuePriceImports() {
  await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const exhausted = await client.query(`UPDATE server_import_runs SET status = 'failed', error_code = 'lease_exhausted', finished_at = now(), lease_token = NULL, lease_expires_at = NULL
      WHERE status = 'running' AND lease_expires_at <= now() AND attempt_count >= 3 RETURNING source_id, preview`);
    for (const row of exhausted.rows) if (!row.preview) await client.query("UPDATE server_price_sources SET failure_count = failure_count + 1, next_run_at = now() + (interval_minutes * interval '1 minute') WHERE id = $1", [row.source_id]);
    await client.query(`INSERT INTO server_import_runs(source_id, source_version)
      SELECT id, version FROM server_price_sources s WHERE enabled AND next_run_at <= now()
      AND NOT EXISTS (SELECT 1 FROM server_import_runs r WHERE r.source_id = s.id AND r.status IN ('queued','running','retry'))
      ON CONFLICT (source_id) WHERE status IN ('queued','running','retry') DO NOTHING`);
  });
}

export async function claimPriceImport(): Promise<ImportClaim | null> {
  return withTransaction(async (client) => {
    const token = randomUUID();
    const result = await client.query(`WITH due AS (
      SELECT r.id FROM server_import_runs r JOIN server_price_sources s ON s.id = r.source_id
      WHERE (r.status IN ('queued','retry') AND r.next_attempt_at <= now() OR r.status = 'running' AND r.lease_expires_at <= now())
        AND r.attempt_count < 3 AND r.source_version = s.version AND (s.enabled OR r.preview)
      ORDER BY r.next_attempt_at, r.id FOR UPDATE OF r SKIP LOCKED LIMIT 1
    ) UPDATE server_import_runs r SET status = 'running', attempt_count = attempt_count + 1,
      lease_token = $1, lease_expires_at = now() + interval '2 minutes' FROM due WHERE r.id = due.id
      RETURNING r.id::text, r.source_id, r.source_version, r.preview, r.attempt_count, r.lease_token`, [token]);
    return result.rows[0] ?? null;
  });
}

export async function finishPriceImport(claim: ImportClaim, items: FeedItem[], fetchedAt: Date) {
  // Validate again at the orchestration boundary, including custom adapters.
  const safeItems = snapshotSchema.parse({ schema_version: 1, complete: true, items }).items;
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const run = (await client.query("SELECT * FROM server_import_runs WHERE id = $1 FOR UPDATE", [claim.id])).rows[0];
    const source = (await client.query("SELECT * FROM server_price_sources WHERE id = $1 FOR UPDATE", [claim.source_id])).rows[0] as PriceSource;
    if (!run || run.status !== "running" || run.lease_token !== claim.lease_token || new Date(run.lease_expires_at).getTime() <= Date.now() || source.version !== claim.source_version || (!source.enabled && !claim.preview)) return { outcome: "discarded", applied: 0, review: 0 };
    const links = (await client.query("SELECT * FROM server_offer_import_links WHERE source_id = $1", [source.id])).rows;
    const seen = new Set(safeItems.map((i) => i.external_id));
    let applied = 0; let review = 0;
    const stage = async (externalId: string, kind: string, item: FeedItem | null, offer: OfferRecord | null, reasons: string[], at: Date) => {
      await client.query("UPDATE server_import_candidates SET status = 'superseded' WHERE source_id = $1 AND external_id = $2 AND status = 'pending'", [source.id, externalId]);
      return (await client.query(`INSERT INTO server_import_candidates(source_id, run_id, source_version, external_id, offer_id, base_version, kind, payload, before_pricing, reasons, fetched_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11) RETURNING *`,
      [source.id, run.id, source.version, externalId, offer?.id ?? null, offer?.version ?? null, kind, item ? JSON.stringify(item) : null, offer?.before_pricing ? JSON.stringify(offer.before_pricing) : null, JSON.stringify(reasons), at])).rows[0];
    };
    for (const item of safeItems) {
      const link = links.find((l) => l.external_id === item.external_id);
      if (link && !link.enabled) continue;
      const offer = link ? await getOffer(client, link.offer_id) : null;
      if (offer && offer.provider_id !== source.provider_id) throw new ImportFailure("mapping_provider_mismatch");
      const observed = item.observed_at ? Date.parse(item.observed_at) : fetchedAt.getTime();
      if (!Number.isFinite(observed) || observed > Date.now() + 60000) throw new ImportFailure("invalid_observation_time");
      // A provider can timestamp its response after our request began. Clamp
      // small clock skew conservatively; never grant future freshness.
      const at = new Date(Math.min(observed, fetchedAt.getTime()));
      const reasons = reviewReasons(source, !!link?.auto_update, item, offer);
      if (claim.preview) reasons.push("Preview only; this run cannot change current pricing.");
      if (Date.now() - at.getTime() >= source.fresh_minutes * 60000) reasons.push("The source observation is already stale.");
      const candidate = await stage(item.external_id, "price", item, offer, reasons, at);
      if (link && !claim.preview) await client.query("UPDATE server_offer_import_links SET missing_count = 0 WHERE id = $1", [link.id]);
      if (!reasons.length && offer) { await applyCandidate(client, candidate, source, offer, "pricing-import", "Automatically accepted validated price within the configured policy."); applied++; }
      else review++;
    }
    if (!claim.preview) for (const link of links.filter((l) => l.enabled && !seen.has(l.external_id))) {
      const changed = (await client.query("UPDATE server_offer_import_links SET missing_count = missing_count + 1 WHERE id = $1 RETURNING missing_count", [link.id])).rows[0];
      if (changed.missing_count >= 2) {
        const offer = await getOffer(client, link.offer_id);
        await stage(link.external_id, "missing", null, offer, ["Absent from at least two complete, nonempty snapshots. Approval marks availability unavailable; it does not delete the offer."], fetchedAt); review++;
      }
    }
    await client.query("UPDATE server_import_runs SET status = 'succeeded', fetched_at = $2, finished_at = now(), lease_token = NULL, lease_expires_at = NULL, item_count = $3, applied_count = $4, review_count = $5, error_code = NULL WHERE id = $1", [run.id, fetchedAt, safeItems.length, applied, review]);
    if (!claim.preview) await client.query("UPDATE server_price_sources SET last_success_at = now(), failure_count = 0, next_run_at = now() + (interval_minutes * interval '1 minute') WHERE id = $1", [source.id]);
    return { outcome: "succeeded", applied, review };
  });
}

export async function failPriceImport(claim: ImportClaim, failure: ImportFailure) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const run = (await client.query("SELECT * FROM server_import_runs WHERE id = $1 FOR UPDATE", [claim.id])).rows[0];
    if (!run || run.status !== "running" || run.lease_token !== claim.lease_token || new Date(run.lease_expires_at).getTime() <= Date.now()) return;
    const retry = failure.retryable && claim.attempt_count < 3;
    const wait = Math.max(failure.retryAfterSeconds, claim.attempt_count === 1 ? 120 : 600) + Math.floor(Math.random() * 15);
    await client.query(`UPDATE server_import_runs SET status = $2, error_code = $3, lease_token = NULL, lease_expires_at = NULL,
      next_attempt_at = now() + ($4 * interval '1 second'), finished_at = CASE WHEN $2 = 'failed' THEN now() ELSE NULL END WHERE id = $1`, [claim.id, retry ? "retry" : "failed", failure.code, wait]);
    if (!retry && !claim.preview) await client.query("UPDATE server_price_sources SET failure_count = failure_count + 1, next_run_at = now() + (interval_minutes * interval '1 minute') WHERE id = $1", [claim.source_id]);
  });
}

export async function dispatchPriceImports(options: { maxRuns?: number; fetchSnapshot?: (source: PriceSource) => Promise<FeedItem[]> } = {}) {
  const start = Date.now();
  await pool.query("INSERT INTO server_import_scheduler_state(singleton, last_tick_at) VALUES (true, now()) ON CONFLICT(singleton) DO UPDATE SET last_tick_at = now()");
  await queueDuePriceImports();
  const outcomes = [];
  for (let i = 0; i < Math.min(2, options.maxRuns ?? 2) && Date.now() - start < 30000; i++) {
    const claim = await claimPriceImport();
    if (!claim) break;
    const fetchedAt = new Date();
    try {
      const source = (await pool.query("SELECT * FROM server_price_sources WHERE id = $1", [claim.source_id])).rows[0] as PriceSource;
      outcomes.push(await finishPriceImport(claim, await (options.fetchSnapshot ?? fetchPriceSnapshot)(source), fetchedAt));
    } catch (error) {
      const failure = error instanceof ImportFailure ? error : new ImportFailure("invalid_or_failed_import");
      await failPriceImport(claim, failure); outcomes.push({ outcome: "failed", code: failure.code });
    }
  }
  await sweepServerImportAlerts();
  return { outcomes };
}
