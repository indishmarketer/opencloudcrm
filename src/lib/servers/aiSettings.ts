import { searchSettingsSchema, type SearchSettings } from "@/lib/servers/searchSettingsSchema";
export { searchSettingsSchema, type SearchSettings } from "@/lib/servers/searchSettingsSchema";
import { pool, withTransaction } from "@/lib/db";
import { CatalogError } from "@/lib/servers/catalog";
export async function getSearchSettings() {
  const row = (await pool.query("SELECT value FROM site_settings WHERE key='server_search_settings'")).rows[0];
  const parsed = row ? JSON.parse(row.value) : { version: 0, settings: {} };
  return { version: parsed.version as number, settings: searchSettingsSchema.parse(parsed.settings) };
}
export function searchReadiness(settings: SearchSettings) {
  return { gemini: !!process.env.SERVER_SEARCH_GEMINI_KEY && !!settings.gemini_model, openrouter: !!process.env.SERVER_SEARCH_OPENROUTER_KEY && !!settings.openrouter_model,
    protection: !!process.env.TURNSTILE_SECRET_KEY && !!process.env.TURNSTILE_SITE_KEY && process.env.SERVER_SEARCH_TRUSTED_PROXY === "true" };
}
export async function saveSearchSettings(settings: SearchSettings, version: number, actor: string) {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(243,1)");
    const row=(await client.query("SELECT value FROM site_settings WHERE key='server_search_settings' FOR UPDATE")).rows[0];
    const current=row ? JSON.parse(row.value).version : 0;
    if(current !== version) throw new CatalogError("Search settings changed. Reload before saving.",409);
    const value={version:version+1,settings:searchSettingsSchema.parse(settings)};
    if(value.settings.enabled) { const ready=searchReadiness(value.settings); if(!ready.protection || (!ready.gemini && !ready.openrouter)) throw new CatalogError("Configure a dedicated search key, model, Turnstile, and trusted proxy before enabling AI search."); }
    await client.query("INSERT INTO site_settings(key,value,updated_at) VALUES('server_search_settings',$1,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()",[JSON.stringify(value)]);
    await client.query("DELETE FROM server_ai_cache");
    await client.query("INSERT INTO server_ai_settings_audit(settings,actor) VALUES($1::jsonb,$2)",[JSON.stringify(value),actor]);
    return value;
  });
}
