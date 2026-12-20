import { z } from "zod";
import { serverAdminRequest, readServerBody } from "@/lib/servers/admin";
import { getSearchSettings, saveSearchSettings, searchReadiness, searchSettingsSchema } from "@/lib/servers/aiSettings";
import { CatalogError } from "@/lib/servers/catalog";
export async function GET(req: Request) { return serverAdminRequest(req,async()=>{ const value=await getSearchSettings(); return {...value,readiness:searchReadiness(value.settings)}; }); }
export async function PUT(req: Request) { return serverAdminRequest(req,async(actor,owner)=>{
  if(!owner) throw new CatalogError('Only the owner can configure AI search.',403);
  const body=z.object({settings:searchSettingsSchema,version:z.number().int().nonnegative()}).strict().parse(await readServerBody(req));
  const value=await saveSearchSettings(body.settings,body.version,actor);
  return {...value,readiness:searchReadiness(value.settings)};
}); }
