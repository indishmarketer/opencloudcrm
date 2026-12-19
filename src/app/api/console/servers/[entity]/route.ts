import { saveServerRecord } from "@/lib/servers/catalog";
import { readServerBody, serverAdminRequest, serverEntity } from "@/lib/servers/admin";
import { entitySchemas } from "@/lib/servers/schemas";

export async function POST(req: Request, { params }: { params: Promise<{ entity: string }> }) {
  return serverAdminRequest(req, async (actor, isOwner) => {
    const entity = serverEntity((await params).entity);
    const data = entitySchemas[entity].parse(await readServerBody(req));
    return saveServerRecord({ entity, id: null, data, actor, isOwner });
  });
}
