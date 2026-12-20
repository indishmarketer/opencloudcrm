import { serverAdminRequest, readServerBody } from "@/lib/servers/admin";
import { searchDirectory } from "@/lib/servers/directory";
import { directoryQuerySchema } from "@/lib/servers/directorySearch";
export async function POST(req: Request) { return serverAdminRequest(req,async()=> (await searchDirectory(directoryQuerySchema.parse(await readServerBody(req)))).result); }
