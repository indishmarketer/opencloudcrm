import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { pool } from "@/lib/db";

const ALLOWED_KEYS = new Set([
  "promo_banner_enabled",
  "promo_banner_text",
  "promo_banner_link",
]);

const DEFAULTS: Record<string, string> = {
  promo_banner_enabled: "false",
  promo_banner_text: "",
  promo_banner_link: "/",
  promo_banner_version: "1",
};

export async function GET() {
  const isAdmin = await getAdminSession();
  if (!isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const result = await pool.query("SELECT key, value FROM site_settings");
    const settings: Record<string, string> = { ...DEFAULTS };
    for (const row of result.rows) settings[row.key] = row.value;
    return NextResponse.json({ settings });
  } catch (err: unknown) {
    console.error("[site-settings GET]", err);
    return NextResponse.json({ error: "Failed to load site settings" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const isAdmin = await getAdminSession();
  if (!isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const updates: { key: string; value: string }[] = [];
    let contentChanged = false;

    for (const [k, v] of Object.entries(body)) {
      if (!ALLOWED_KEYS.has(k)) continue;
      if (typeof v !== "string") continue;
      const strVal = v.trim();

      if (k === "promo_banner_enabled" && strVal !== "true" && strVal !== "false") {
        return NextResponse.json({ error: "promo_banner_enabled must be 'true' or 'false'" }, { status: 400 });
      }
      if (k === "promo_banner_text" && strVal.length > 200) {
        return NextResponse.json({ error: "Banner text is too long (max 200 chars)" }, { status: 400 });
      }
      if (k === "promo_banner_link" && (strVal.length > 300 || !strVal.startsWith("/"))) {
        return NextResponse.json({ error: "Banner link must be a relative path starting with /" }, { status: 400 });
      }
      if (k === "promo_banner_text" || k === "promo_banner_link") contentChanged = true;
      updates.push({ key: k, value: strVal });
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No valid settings provided" }, { status: 400 });
    }

    for (const update of updates) {
      await pool.query(
        `INSERT INTO site_settings (key, value, updated_at)
         VALUES ($1, $2, now())
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()`,
        [update.key, update.value]
      );
    }

    // Bump the version whenever the visible text/link changes, so visitors
    // who already dismissed the OLD banner see the new one instead of it
    // staying hidden forever from their earlier dismissal.
    if (contentChanged) {
      await pool.query(
        `INSERT INTO site_settings (key, value, updated_at)
         VALUES ('promo_banner_version', '1', now())
         ON CONFLICT (key) DO UPDATE SET value = (COALESCE(site_settings.value, '0')::int + 1)::text, updated_at = now()`
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error("[site-settings PATCH]", err);
    return NextResponse.json({ error: "Failed to update site settings" }, { status: 500 });
  }
}
