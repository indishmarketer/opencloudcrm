import { pool, withTransaction } from "@/lib/db";

/** Use the existing Needs attention / optional digest outbox. Episodes resolve
 * on recovery; a recurring problem creates one new alert, without repeat spam. */
export async function sweepServerImportAlerts() {
  const sources = await pool.query(`SELECT s.*,
    (SELECT count(*)::int FROM server_offer_import_links l JOIN server_offers o ON o.id = l.offer_id
      LEFT JOIN server_price_observations b ON b.id = o.current_price_id
      WHERE l.source_id = s.id AND l.enabled AND o.status = 'published'
        AND (b.verified_at IS NULL OR coalesce(b.expires_at, b.verified_at + interval '14 days') < now())) AS expired_offers
    FROM server_price_sources s`);
  const state = (await pool.query("SELECT last_tick_at FROM server_import_scheduler_state WHERE singleton = true")).rows[0];
  const enabled = sources.rows.filter((s) => s.enabled);
  const baseline = state ? new Date(state.last_tick_at).getTime() : Math.min(...enabled.map((s) => new Date(s.updated_at).getTime()));
  const schedulerMissing = enabled.length > 0 && Date.now() - baseline > 15 * 60000;
  let raised = 0;
  for (const source of sources.rows) {
    const last = new Date(source.last_success_at ?? source.updated_at).getTime();
    const issues = [
      { category: "failure", active: source.failure_count > 0, title: `Pricing connection needs attention: ${source.name}`, detail: "An import failed after retries or returned invalid data. Existing prices were retained. Review run history and connection settings." },
      { category: "overdue", active: Date.now() - last > (source.interval_minutes * 2 + 10) * 60000, title: `Pricing imports are overdue: ${source.name}`, detail: "No successful complete feed has arrived within the expected schedule. Check the scheduler and provider connection." },
      { category: "expired", active: source.expired_offers > 0, title: `Published prices have expired: ${source.name}`, detail: `${source.expired_offers} mapped published offers have no eligible current price. Check pending reviews and manual pricing.` },
      { category: "scheduler", active: schedulerMissing, title: "Server pricing scheduler has stopped checking in", detail: "No pricing scheduler heartbeat has been recorded for more than fifteen minutes. Check the scheduled pricing job." },
    ];
    for (const issue of issues) await withTransaction(async (client) => {
      await client.query("INSERT INTO server_import_alert_states(source_id, category) VALUES ($1,$2) ON CONFLICT DO NOTHING", [source.id, issue.category]);
      const old = (await client.query("SELECT * FROM server_import_alert_states WHERE source_id = $1 AND category = $2 FOR UPDATE", [source.id, issue.category])).rows[0];
      const active = !!source.enabled && issue.active;
      if (!active) {
        if (old.active) {
          await client.query("UPDATE server_import_alert_states SET active = false WHERE source_id = $1 AND category = $2", [source.id, issue.category]);
          await client.query("UPDATE system_alerts SET resolved_at = coalesce(resolved_at, now()), resolved_by = coalesce(resolved_by, 'system') WHERE dedupe_key = $1", [`server-pricing:${issue.category}:${source.id}:${old.generation}`]);
        }
        return;
      }
      const generation = old.active ? old.generation : old.generation + 1;
      await client.query("UPDATE server_import_alert_states SET active = true, generation = $3 WHERE source_id = $1 AND category = $2", [source.id, issue.category, generation]);
      const result = await client.query(`INSERT INTO system_alerts(kind, dedupe_key, severity, title, detail, link, emailed_at)
        VALUES ('server_pricing',$1,'warning',$2,$3,'/console/servers/imports',CASE WHEN $4 THEN NULL ELSE now() END)
        ON CONFLICT(dedupe_key) DO NOTHING RETURNING id`, [`server-pricing:${issue.category}:${source.id}:${generation}`, issue.title, issue.detail, source.notify_email]);
      if (result.rowCount) raised++;
    });
  }
  return raised;
}
