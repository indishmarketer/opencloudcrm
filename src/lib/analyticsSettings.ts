import { pool } from "@/lib/db";
import { decryptCredential, encryptCredential } from "@/lib/secureCredential";

// Connector settings for /console/analytics. Secrets are encrypted at rest
// and never returned to the browser, only a "configured" flag.

export const SETTING_KEYS = {
  clarityProjectId: { secret: false },
  clarityApiToken: { secret: true },
  yandexOauthToken: { secret: true },
  yandexHostId: { secret: false },
  yandexRelayUrl: { secret: false },
} as const;
export type SettingKey = keyof typeof SETTING_KEYS;

let cache: { values: Partial<Record<SettingKey, string>>; at: number } | null = null;

export function isSettingKey(v: unknown): v is SettingKey {
  return typeof v === "string" && v in SETTING_KEYS;
}

export async function getAnalyticsSettings(): Promise<Partial<Record<SettingKey, string>>> {
  if (cache && Date.now() - cache.at < 60_000) return cache.values;
  const values: Partial<Record<SettingKey, string>> = {};
  try {
    const { rows } = await pool.query<{ key: string; value: string }>("SELECT key, value FROM analytics_settings");
    for (const r of rows) {
      if (!isSettingKey(r.key)) continue;
      try {
        values[r.key] = SETTING_KEYS[r.key].secret ? decryptCredential(r.value) : r.value;
      } catch {
        // undecryptable (secret rotated): treat as unset
      }
    }
  } catch {
    // table not migrated yet
  }
  cache = { values, at: Date.now() };
  return values;
}

export async function saveAnalyticsSetting(key: SettingKey, value: string | null): Promise<void> {
  const v = value?.trim() || "";
  if (!v) {
    await pool.query("DELETE FROM analytics_settings WHERE key = $1", [key]);
  } else {
    await pool.query(
      `INSERT INTO analytics_settings (key, value, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, SETTING_KEYS[key].secret ? encryptCredential(v) : v],
    );
  }
  cache = null;
}

/** What the console may see: plain values for non-secrets, a flag for secrets. */
export async function publicAnalyticsSettings() {
  const s = await getAnalyticsSettings();
  return {
    clarityProjectId: s.clarityProjectId || "",
    clarityApiToken: !!s.clarityApiToken,
    yandexOauthToken: !!s.yandexOauthToken,
    yandexHostId: s.yandexHostId || "",
    yandexRelayUrl: s.yandexRelayUrl || "",
    bingApiKey: !!process.env.BING_API_KEY,
    googleServiceAccount: !!process.env.GOOGLE_SERVICE_ACCOUNT_JSON,
    ai: {
      openai: !!process.env.OPENAI_API_KEY,
      gemini: !!process.env.GEMINI_API_KEY,
      anthropic: !!process.env.ANTHROPIC_API_KEY,
    },
  };
}
