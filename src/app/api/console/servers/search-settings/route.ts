import { z } from "zod";
import { serverAdminRequest, readServerBody } from "@/lib/servers/admin";
import { getSearchSettings, saveSearchSettings, searchReadiness, searchSettingsSchema } from "@/lib/servers/aiSettings";
import { CatalogError } from "@/lib/servers/catalog";
import { pool } from "@/lib/db";

async function dailyUsage() {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const [globalRes, topRes] = await Promise.all([
      pool.query<{ count: number }>("SELECT count::int FROM server_ai_usage WHERE bucket = $1", [`calls:${day}`]),
      pool.query<{ top: number }>("SELECT COALESCE(MAX(count), 0)::int AS top FROM server_ai_usage WHERE bucket LIKE $1", [`session-day:%:${day}`]),
    ]);
    return { callsToday: globalRes.rows[0]?.count ?? 0, topVisitorCallsToday: topRes.rows[0]?.top ?? 0 };
  } catch {
    return { callsToday: 0, topVisitorCallsToday: 0 };
  }
}

export async function GET(req: Request) {
  return serverAdminRequest(req, async () => {
    const [value, usage] = await Promise.all([getSearchSettings(), dailyUsage()]);
    return { ...value, readiness: searchReadiness(value.settings), usage };
  });
}
export async function PUT(req: Request) {
  return serverAdminRequest(req, async (actor, owner) => {
    if (!owner) throw new CatalogError("Only the owner can configure AI search.", 403);
    const body = z.object({ settings: searchSettingsSchema, version: z.number().int().nonnegative() }).strict().parse(await readServerBody(req));
    const value = await saveSearchSettings(body.settings, body.version, actor);
    return { ...value, readiness: searchReadiness(value.settings), usage: await dailyUsage() };
  });
}
