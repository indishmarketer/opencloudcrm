import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAdminSessionEmail, isSameOriginPost } from "@/lib/auth";
import { isConsoleOwner } from "@/lib/consoleAdmins";
import { isUniqueViolation } from "@/lib/db";
import { CatalogError } from "@/lib/servers/catalog";
import { ENTITIES, type ServerEntity } from "@/lib/servers/schemas";
import { validateToken } from "@/lib/apiTokens";
import { pool } from "@/lib/db";

export async function serverAdminRequest(req: Request, run: (actor: string, owner: boolean) => Promise<unknown>) {
  const bearer = req.headers.get("authorization")?.startsWith("Bearer ");
  let actor: string | null = null;
  let tokenActor = false;
  if (bearer) {
    const id = await validateToken(req, req.method === "GET" ? "servers:read" : "servers:write");
    if (id !== false) {
      const row = (await pool.query("SELECT created_by FROM api_tokens WHERE id = $1 AND revoked_at IS NULL", [id])).rows[0];
      actor = row?.created_by ?? null;
      tokenActor = true;
    }
  } else actor = await getAdminSessionEmail();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!tokenActor && req.method !== "GET" && !isSameOriginPost(req)) return NextResponse.json({ error: "A same-origin request is required." }, { status: 403 });
  try {
    return NextResponse.json(await run(tokenActor ? `api-token:${actor}` : actor, isConsoleOwner(actor)), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof CatalogError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof ZodError) return NextResponse.json({ error: error.issues.map((issue) => `${issue.path.join(".") || "Record"}: ${issue.message}`).join("\n") }, { status: 400 });
    if (isUniqueViolation(error)) return NextResponse.json({ error: "That slug already exists. Choose a different slug." }, { status: 409 });
    if (error && typeof error === "object" && "code" in error && error.code === "42P01") return NextResponse.json({ error: "The server catalog database is not installed yet. Apply the pending database migrations, then reload." }, { status: 503 });
    console.error("Server catalog request failed", error);
    return NextResponse.json({ error: "Could not save or load the catalog. Try again." }, { status: 500 });
  }
}

export function serverEntity(value: string): ServerEntity {
  if (!(ENTITIES as readonly string[]).includes(value)) throw new CatalogError("Unknown catalog section.", 404);
  return value as ServerEntity;
}

export function serverId(value: string): number {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) throw new CatalogError("Invalid record ID.", 400);
  return Number(value);
}

export async function readServerBody(req: Request): Promise<Record<string, unknown>> {
  const reader = req.body?.getReader();
  if (!reader) throw new CatalogError("A JSON record is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 100000) { await reader.cancel(); throw new CatalogError("Record is too large.", 413); }
    chunks.push(value);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch { throw new CatalogError("Enter a valid JSON record."); }
}
