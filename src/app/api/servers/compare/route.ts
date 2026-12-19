import { compareSchema } from "@/lib/servers/finder";
import { comparePublicServers } from "@/lib/servers/publicCatalog";
import { readPublicBody, serverPublicRequest } from "@/lib/servers/publicApi";

export async function POST(req: Request) {
  return serverPublicRequest(req, async () => {
    const { ids, filters } = compareSchema.parse(await readPublicBody(req));
    return comparePublicServers(ids, filters);
  });
}
