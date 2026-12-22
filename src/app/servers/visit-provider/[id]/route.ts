import { directoryProviderDestination } from "@/lib/servers/directory";
import { publicUrlSchema } from "@/lib/servers/schemas";
export async function GET(req: Request, {params}: {params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!/^[1-9]\d{0,9}$/.test(id)) return new Response('Provider not found',{status:404});
  const destination=publicUrlSchema.safeParse(await directoryProviderDestination(Number(id)));
  if(!destination.success || !destination.data) return new Response('Provider not available',{status:404});
  return new Response(null,{status:302,headers:{Location:destination.data,'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
