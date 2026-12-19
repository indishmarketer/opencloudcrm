import { pool, withTransaction, isUniqueViolation } from "@/lib/db";
import { CatalogError } from "@/lib/servers/catalog";
import type { PriceSourceInput } from "@/lib/servers/importSchemas";

export async function getImportDashboard() {
  const [sources, links, candidates, runs, scheduler] = await Promise.all([
    pool.query(`SELECT s.*, p.name AS provider_name FROM server_price_sources s JOIN server_providers p ON p.id = s.provider_id ORDER BY s.name, s.id LIMIT 1000`),
    pool.query(`SELECT l.*, o.name AS offer_name, p.name AS plan_name FROM server_offer_import_links l
      JOIN server_offers o ON o.id = l.offer_id JOIN server_plans p ON p.id = o.plan_id ORDER BY l.id DESC LIMIT 2000`),
    pool.query(`SELECT c.*, s.name AS source_name, s.provider_id, o.name AS offer_name, r.preview
      FROM server_import_candidates c JOIN server_price_sources s ON s.id = c.source_id
      JOIN server_import_runs r ON r.id = c.run_id LEFT JOIN server_offers o ON o.id = c.offer_id
      ORDER BY CASE WHEN c.status = 'pending' THEN 0 ELSE 1 END, c.id DESC LIMIT 100`),
    pool.query(`SELECT r.*, s.name AS source_name FROM server_import_runs r JOIN server_price_sources s ON s.id = r.source_id ORDER BY r.id DESC LIMIT 50`),
    pool.query("SELECT last_tick_at FROM server_import_scheduler_state WHERE singleton = true"),
  ]);
  return {
    sources: sources.rows.map((source) => ({ ...source, credential_configured: !!source.credential_env && !!process.env[source.credential_env] })),
    links: links.rows, candidates: candidates.rows, runs: runs.rows, last_tick_at: scheduler.rows[0]?.last_tick_at ?? null, generated_at: new Date().toISOString(),
  };
}

export async function savePriceSource(data: PriceSourceInput, actor: string, id: number | null, version?: number) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const old = id === null ? null : (await client.query("SELECT * FROM server_price_sources WHERE id = $1 FOR UPDATE", [id])).rows[0];
    if (id !== null && !old) throw new CatalogError("Connection not found.", 404);
    if (old && old.version !== version) throw new CatalogError("This connection changed. Reload before saving.", 409);
    if (old && old.provider_id !== data.provider_id) throw new CatalogError("A connection cannot move between providers.");
    if (!(await client.query("SELECT 1 FROM server_providers WHERE id = $1", [data.provider_id])).rowCount) throw new CatalogError("Choose an existing provider.");
    const entries = Object.entries({ ...data, credential_env: data.credential_env || null, adapter_config: JSON.stringify(data.adapter_config) });
    const values = entries.map(([, value]) => value);
    const saved = id === null ? await client.query(`INSERT INTO server_price_sources (${entries.map(([key]) => key).join(",")}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id, version`, values)
      : await client.query(`UPDATE server_price_sources SET ${entries.map(([key], i) => `${key} = $${i + 1}`).join(",")}, version = version + 1,
          updated_at = now(), next_run_at = now(), last_success_at = NULL, failure_count = 0, alert_generation = alert_generation + 1
          WHERE id = $${values.length + 1} RETURNING id, version`, [...values, id]);
    const sourceId = saved.rows[0].id;
    if (old) {
      await client.query("UPDATE server_import_runs SET status = 'cancelled', finished_at = now(), lease_token = NULL, lease_expires_at = NULL WHERE source_id = $1 AND status IN ('queued','retry','running')", [sourceId]);
      await client.query("UPDATE server_import_candidates SET status = 'superseded' WHERE source_id = $1 AND status = 'pending'", [sourceId]);
    }
    await client.query("INSERT INTO server_import_config_audit(actor_email, action, source_id, details) VALUES ($1, $2, $3, $4::jsonb)", [actor, old ? "connection_updated" : "connection_created", sourceId, JSON.stringify(data)]);
    return saved.rows[0];
  });
}

export async function saveImportLink(data: { source_id: number; external_id: string; offer_id: number; enabled: boolean; auto_update: boolean }, actor: string) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const source = (await client.query("SELECT * FROM server_price_sources WHERE id = $1 FOR UPDATE", [data.source_id])).rows[0];
    if (!source) throw new CatalogError("Connection not found.", 404);
    const offer = (await client.query("SELECT p.provider_id FROM server_offers o JOIN server_plans p ON p.id = o.plan_id WHERE o.id = $1", [data.offer_id])).rows[0];
    if (!offer || offer.provider_id !== source.provider_id) throw new CatalogError("Choose an offer belonging to this connection's provider.");
    await client.query(`INSERT INTO server_offer_import_links(source_id, external_id, offer_id, enabled, auto_update)
      VALUES ($1,$2,$3,$4,$5) ON CONFLICT(source_id, external_id) DO UPDATE SET offer_id = EXCLUDED.offer_id,
      enabled = EXCLUDED.enabled, auto_update = EXCLUDED.auto_update, manual_paused_at = NULL, missing_count = 0, updated_at = now()`,
    [data.source_id, data.external_id, data.offer_id, data.enabled, data.auto_update]);
    await client.query("UPDATE server_price_sources SET version = version + 1, next_run_at = now(), updated_at = now() WHERE id = $1", [data.source_id]);
    await client.query("UPDATE server_import_runs SET status = 'cancelled', finished_at = now(), lease_token = NULL, lease_expires_at = NULL WHERE source_id = $1 AND status IN ('queued','retry','running')", [data.source_id]);
    await client.query("UPDATE server_import_candidates SET status = 'superseded' WHERE source_id = $1 AND status = 'pending'", [data.source_id]);
    await client.query("INSERT INTO server_import_config_audit(actor_email, action, source_id, details) VALUES ($1, 'offer_mapping_saved', $2, $3::jsonb)", [actor, data.source_id, JSON.stringify(data)]);
    return { ok: true };
  }).catch((error) => {
    if (isUniqueViolation(error)) throw new CatalogError("This catalog offer is already linked to another external ID or connection. Edit that mapping first.", 409);
    throw error;
  });
}

export async function enqueuePriceImport(sourceId: number, preview: boolean, actor: string) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const source = (await client.query("SELECT * FROM server_price_sources WHERE id = $1 FOR UPDATE", [sourceId])).rows[0];
    if (!source) throw new CatalogError("Connection not found.", 404);
    if (!preview && !source.enabled) throw new CatalogError("Enable the connection first, or queue a preview import.");
    const created = await client.query(`INSERT INTO server_import_runs(source_id, source_version, preview) VALUES ($1,$2,$3)
      ON CONFLICT (source_id) WHERE status IN ('queued','running','retry') DO NOTHING RETURNING id`, [sourceId, source.version, preview]);
    if (!created.rowCount) throw new CatalogError("This connection already has a queued or running import.", 409);
    await client.query("INSERT INTO server_import_config_audit(actor_email, action, source_id) VALUES ($1,$2,$3)", [actor, preview ? "preview_queued" : "import_queued", sourceId]);
    return { id: created.rows[0].id, queued: true };
  });
}
