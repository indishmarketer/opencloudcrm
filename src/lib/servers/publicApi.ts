import { ZodError } from "zod";
import { consumeRateLimit, privateRateLimitKey } from "@/lib/rateLimit";

export async function serverPublicRequest(req: Request, run: () => Promise<unknown>) {
  try {
    const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("x-real-ip") || "anonymous").trim().slice(0, 100);
    const allowed = await consumeRateLimit(`server-finder:${privateRateLimitKey(ip)}`, 120, 60000);
    if (!allowed) return Response.json({ error: "Too many requests. Please try again in a minute." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
    return Response.json(await run(), { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError || error instanceof RangeError) return Response.json({ error: error instanceof ZodError ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n") : "This search is invalid. Reset the filters and try again." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    console.error("Server finder request failed", error);
    return Response.json({ error: "The server catalog is temporarily unavailable. Please try again later." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function readPublicBody(req: Request): Promise<unknown> {
  const reader = req.body?.getReader();
  if (!reader) throw new SyntaxError();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 12000) { await reader.cancel(); throw new RangeError(); }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
