import { finderSchema } from "@/lib/servers/finder";
import { findPublicServers } from "@/lib/servers/publicCatalog";
import { serverPublicRequest } from "@/lib/servers/publicApi";

export async function GET(req: Request) {
  return serverPublicRequest(req, async () => {
    const value = new URL(req.url).searchParams.get("filters") || "{}";
    if (value.length > 10000) throw new RangeError();
    return findPublicServers(finderSchema.parse(JSON.parse(value)));
  });
}
