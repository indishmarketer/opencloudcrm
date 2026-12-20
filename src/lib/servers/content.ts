import { pool, withTransaction } from "@/lib/db";
import { CatalogError } from "@/lib/servers/catalog";
import { serverContentSchema, DEFAULT_SERVER_CONTENT, type ServerFinderContent, type ProviderLogo } from "@/lib/servers/contentSchema";
import { publicUrlSchema } from "@/lib/servers/schemas";

const key = "server_finder_content";
export async function getServerContent(): Promise<{ content: ServerFinderContent; version: number }> {
  try {
    const row = (await pool.query("SELECT value FROM site_settings WHERE key = $1", [key])).rows[0];
    if (row) { const saved = JSON.parse(row.value); return { content: serverContentSchema.parse(saved.content), version: saved.version }; }
  } catch { /* Public content has defaults before setup or on a read failure. */ }
  return { content: DEFAULT_SERVER_CONTENT, version: 0 };
}
export async function saveServerContent(content: ServerFinderContent, version: number, actor: string) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(238, 1)");
    const row = (await client.query("SELECT value FROM site_settings WHERE key = $1 FOR UPDATE", [key])).rows[0];
    const current = row ? JSON.parse(row.value).version : 0;
    if (current !== version) throw new CatalogError("Page content changed. Reload before saving.", 409);
    const parsed = serverContentSchema.parse(content); const next = version + 1;
    await client.query("INSERT INTO site_settings(key,value,updated_at) VALUES ($1,$2,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()", [key, JSON.stringify({ version: next, content: parsed })]);
    await client.query("INSERT INTO server_content_revisions(version,content,actor_email) VALUES ($1,$2::jsonb,$3)", [next, JSON.stringify(parsed), actor]);
    return { content: parsed, version: next };
  });
}
export async function getServerProviderLogos(): Promise<ProviderLogo[]> {
  try {
    const result = await pool.query(`SELECT name, slug, to_jsonb(v)->>'logo_url' AS logo_url FROM server_providers v
      WHERE status='published' AND affiliate_approved AND affiliate_url IS NOT NULL AND to_jsonb(v)->>'logo_url' IS NOT NULL
      AND EXISTS (SELECT 1 FROM server_plans p JOIN server_offers o ON o.plan_id=p.id
        JOIN server_price_observations b ON b.id=o.current_price_id AND b.offer_id=o.id
        WHERE p.provider_id=v.id AND p.status='published' AND o.status='published' AND o.availability<>'unavailable'
          AND b.verified_at<=now() AND coalesce((to_jsonb(b)->>'expires_at')::timestamptz,b.verified_at+interval '14 days')>=now())
      ORDER BY name,id LIMIT 30`);
    return result.rows.filter((row) => publicUrlSchema.safeParse(row.logo_url).success && row.logo_url);
  } catch { return []; }
}
