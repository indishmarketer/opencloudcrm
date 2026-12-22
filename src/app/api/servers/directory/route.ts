import { z } from "zod";
import { directoryQuerySchema } from "@/lib/servers/directorySearch";
import { searchDirectory } from "@/lib/servers/directory";
import { serverPublicRequest, readPublicBody } from "@/lib/servers/publicApi";
import { assistedDirectorySearch } from "@/lib/servers/aiSearch";
import { consumeRateLimit, privateRateLimitKey } from "@/lib/rateLimit";

export async function GET(req: Request) {
  return serverPublicRequest(req, async () => {
    const params=new URL(req.url).searchParams;
    return (await searchDirectory(directoryQuerySchema.parse({q:params.get('q')??'',category:params.get('category')??'all',page:Number(params.get('page')??1),sort:params.get('sort')??'match',provider:params.get('provider')??'',management:params.get('management')??'any',minRam:Number(params.get('minRam')??0),maxBudget:params.get('maxBudget')??''}))).result;
  });
}
export async function POST(req: Request) {
  const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex'};
  try {
    const identity=req.headers.get('cf-connecting-ip')||'untrusted';
    if(!(await consumeRateLimit('directory-post:'+privateRateLimitKey(identity),30,60000))) return Response.json({error:'Too many searches. Please wait a minute.'},{status:429,headers:{...headers,'Retry-After':'60'}});
    const body=z.object({query:directoryQuerySchema,token:z.string().max(2048).default('')}).strict().parse(await readPublicBody(req));
    const result=await assistedDirectorySearch(req,body.query,body.token);
    return Response.json(result.body,{headers:{...headers,...(result.cookie?{'Set-Cookie':result.cookie}:{})}});
  } catch(error) {
    if(error instanceof z.ZodError || error instanceof SyntaxError || error instanceof RangeError) return Response.json({error:'Please shorten or revise your search.'},{status:400,headers});
    // Never bypass admission after a verification, quota or provider error.
    return Response.json({error:'Search assistance is unavailable. Browse a category or try again shortly.'},{status:503,headers});
  }
}
