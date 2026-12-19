import { getServerCatalog } from "@/lib/servers/catalog";
import { serverAdminRequest } from "@/lib/servers/admin";

export async function GET(req: Request) {
  return serverAdminRequest(req, async (_, isOwner) => ({ ...await getServerCatalog(), isOwner }));
}
