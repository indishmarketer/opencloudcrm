import { serverAdminRequest, readServerBody } from "@/lib/servers/admin";
import { CatalogError } from "@/lib/servers/catalog";
import { getImportDashboard, savePriceSource, saveImportLink, enqueuePriceImport } from "@/lib/servers/importAdmin";
import { sourceSchema, linkSchema } from "@/lib/servers/importSchemas";
import { decideImportCandidate } from "@/lib/servers/imports";
import { z } from "zod";

const version = z.number().int().positive();
const commandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save_source"), id: z.number().int().positive().nullable(), version: version.optional(), data: sourceSchema }).strict(),
  z.object({ action: z.literal("save_mapping"), data: linkSchema }).strict(),
  z.object({ action: z.literal("enqueue"), source_id: z.number().int().positive(), preview: z.boolean() }).strict(),
  z.object({ action: z.literal("review"), id: z.string().regex(/^[1-9]\d{0,17}$/), decision: z.enum(["approve", "reject"]), note: z.string().trim().min(1).max(2000) }).strict(),
]);

export async function GET(req: Request) {
  return serverAdminRequest(req, async (_, isOwner) => ({ ...await getImportDashboard(), isOwner }));
}
export async function POST(req: Request) {
  return serverAdminRequest(req, async (actor, isOwner) => {
    const command = commandSchema.parse(await readServerBody(req));
    if (command.action !== "review" && !isOwner) throw new CatalogError("Only the owner can configure or run provider connections.", 403);
    switch (command.action) {
      case "save_source": return savePriceSource(command.data, actor, command.id, command.version);
      case "save_mapping": return saveImportLink(command.data, actor);
      case "enqueue": return enqueuePriceImport(command.source_id, command.preview, actor);
      case "review": return decideImportCandidate(command.id, command.decision, command.note, actor);
    }
  });
}
