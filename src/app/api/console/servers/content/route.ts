import { z } from "zod";
import { serverAdminRequest, readServerBody } from "@/lib/servers/admin";
import { getServerContent, saveServerContent } from "@/lib/servers/content";
import { serverContentSchema } from "@/lib/servers/contentSchema";
export async function GET(req: Request) { return serverAdminRequest(req, () => getServerContent()); }
export async function PUT(req: Request) {
  return serverAdminRequest(req, async (actor) => {
    const body = z.object({ content: serverContentSchema, version: z.number().int().nonnegative() }).strict().parse(await readServerBody(req));
    return saveServerContent(body.content, body.version, actor);
  });
}
