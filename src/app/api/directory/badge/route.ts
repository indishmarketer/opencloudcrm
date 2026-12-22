import { NextRequest, NextResponse } from "next/server";
import { getSiteIdentity, resolveSiteName } from "@/lib/siteIdentity";
import { escapeHtml } from "@/lib/escapeHtml";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const theme = req.nextUrl.searchParams.get("theme") === "light" ? "light" : "dark";
  const name = resolveSiteName(await getSiteIdentity());
  const shortName = name.length > 22 ? `${name.slice(0, 21)}…` : name;
  const foreground = theme === "light" ? "#1b1a17" : "#ffffff";
  const background = theme === "light" ? "#ffffff" : "#161616";
  const border = theme === "light" ? "#e3ddd0" : "#393937";
  const starColor = theme === "light" ? "#9c5f1f" : "#d99342";
  const safeName = escapeHtml(shortName);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="212" height="56" viewBox="0 0 212 56" role="img" aria-label="Listed on ${escapeHtml(name)}"><rect x="1" y="1" width="210" height="54" rx="12" fill="${background}" stroke="${border}" stroke-width="1.5"/><path d="M27 17.5l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2-5.7-3-5.7 3 1.1-6.2-4.5-4.4 6.3-.9z" fill="${starColor}"/><text x="48" y="23" font-family="Arial,sans-serif" font-size="9.5" font-weight="600" letter-spacing="1.1" fill="${foreground}" opacity="0.72">LISTED ON</text><text x="48" y="39" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="${foreground}">${safeName}</text></svg>`;
  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
