import { getAffiliateDestination } from "@/lib/servers/publicCatalog";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) return new Response("Offer not found.", { status: 404 });
  try {
    const destination = await getAffiliateDestination(Number(id));
    if (!destination) return new Response("This offer is no longer available. Return to the server finder for current options.", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
    return new Response(null, { status: 302, headers: { Location: destination, "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "strict-origin-when-cross-origin" } });
  } catch { return new Response("The provider link is temporarily unavailable. Please try again later.", { status: 503 }); }
}
