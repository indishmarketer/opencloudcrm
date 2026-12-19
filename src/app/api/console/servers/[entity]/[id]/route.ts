import { CatalogError, getServerHistory, saveServerRecord } from "@/lib/servers/catalog";
import { readServerBody, serverAdminRequest, serverEntity, serverId } from "@/lib/servers/admin";
import { entitySchemas } from "@/lib/servers/schemas";

type Context = { params: Promise<{ entity: string; id: string }> };

export async function GET(req: Request, { params }: Context) {
  return serverAdminRequest(req, async () => {
    const { entity, id } = await params;
    return getServerHistory(serverEntity(entity), serverId(id));
  });
}

export async function PUT(req: Request, { params }: Context) {
  return serverAdminRequest(req, async (actor, isOwner) => {
    const paramsValue = await params;
    const entity = serverEntity(paramsValue.entity);
    const { version, ...body } = await readServerBody(req);
    if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1) throw new CatalogError("A valid record version is required.");
    return saveServerRecord({ entity, id: serverId(paramsValue.id), version, data: entitySchemas[entity].parse(body), actor, isOwner });
  });
}
