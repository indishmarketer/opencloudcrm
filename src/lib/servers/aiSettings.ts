import { searchSettingsSchema, type SearchSettings } from "@/lib/servers/searchSettingsSchema";
export { searchSettingsSchema, type SearchSettings } from "@/lib/servers/searchSettingsSchema";
import { pool, withTransaction } from "@/lib/db";
import { CatalogError } from "@/lib/servers/catalog";
export async function getSearchSettings() {
  const row = (await pool.query("SELECT value FROM site_settings WHERE key='server_search_settings'")).rows[0];
  const parsed = row ? JSON.parse(row.value) : { version: 0, settings: {} };
  // A stored settings shape from a retired schema (e.g. old gemini_model/openrouter_model fields)
  // must not 500 every directory search -- fall back to disabled defaults until re-saved.
  let settings: SearchSettings;
  try { settings = searchSettingsSchema.parse(parsed.settings); } catch { settings = searchSettingsSchema.parse({}); }
  return { version: parsed.version as number, settings };
}
export function searchReadiness(_settings: SearchSettings) {
  return { decision: !!(process.env.SERVER_SEARCH_POLLINATIONS_KEY || process.env.POLLINATIONS_API_KEY),
    protection: !!process.env.TURNSTILE_SECRET_KEY && !!process.env.TURNSTILE_SITE_KEY && process.env.SERVER_SEARCH_TRUSTED_PROXY === "true" };
}
export async function saveSearchSettings(settings: SearchSettings, version: number, actor: string) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(243,1)");
    const row=(await client.query("SELECT value FROM site_settings WHERE key='server_search_settings' FOR UPDATE")).rows[0];
    const current=row ? JSON.parse(row.value).version : 0;
    if(current !== version) throw new CatalogError("Search settings changed. Reload before saving.",409);
    const value={version:version+1,settings:searchSettingsSchema.parse(settings)};
    if(value.settings.enabled) { const ready=searchReadiness(value.settings); if(!ready.protection || !ready.decision) throw new CatalogError("Configure the decision-model key, Turnstile, and trusted proxy before enabling AI search."); }
    await client.query("INSERT INTO site_settings(key,value,updated_at) VALUES('server_search_settings',$1,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()",[JSON.stringify(value)]);
    await client.query("DELETE FROM server_ai_cache");
    await client.query("INSERT INTO server_ai_settings_audit(settings,actor) VALUES($1::jsonb,$2)",[JSON.stringify(value),actor]);
    return value;
  });
}
