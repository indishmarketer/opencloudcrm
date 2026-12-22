import { NextRequest } from "next/server";
import { SITE_NAME } from "@/config/brand";
import { renderDirectoryOgCard } from "@/lib/toolsOgImage";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const title = (searchParams.get("title") || SITE_NAME).trim().slice(0, 120);
  const subtitle = (searchParams.get("subtitle") || "").trim().slice(0, 200);
  const eyebrow = (searchParams.get("eyebrow") || SITE_NAME).trim().slice(0, 60);
  const badge = (searchParams.get("badge") || "").trim().slice(0, 48);
  const dark = searchParams.get("theme") !== "light";

  const response = renderDirectoryOgCard({
    eyebrow,
    title,
    subtitle: subtitle || undefined,
    badges: badge ? [badge] : [],
    dark,
    siteName: SITE_NAME,
  });

  response.headers.set("Cache-Control", "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800");
  return response;
}
