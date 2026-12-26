/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { fetchSafeRemoteImage } from "@/lib/safeRemoteImage";
import { detectImageMimeType, loadSharp } from "@/lib/imagePolicy";
import { SITE_NAME } from "@/config/brand";

export const OG_SIZE = { width: 1200, height: 630 };

/** Converts a remote logo/image into a data URI so Satori never fails on
 * unsupported formats or slow external hosts. Uses `sharp` on Node/Docker
 * and falls back to PNG/JPEG/GIF data URIs on Cloudflare Workers. */
export async function safeOgLogoDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url.trim())) return null;
  try {
    const { bytes } = await fetchSafeRemoteImage(url.trim(), 1_500_000);
    const sharp = await loadSharp();
    if (sharp) {
      const png = await sharp(bytes)
        .resize(144, 144, {
          fit: "contain",
          background: { r: 255, g: 255, b: 255, alpha: 0 },
        })
        .png()
        .toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    }
    const mime = detectImageMimeType(bytes);
    if (mime === "image/png" || mime === "image/jpeg" || mime === "image/gif") {
      return `data:${mime};base64,${bytes.toString("base64")}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function renderDirectoryOgCard({
  eyebrow,
  title,
  subtitle,
  badges = [],
  logoDataUrl,
  initialLetter,
  dark = true,
  siteName = SITE_NAME,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  badges?: string[];
  logoDataUrl?: string | null;
  initialLetter?: string;
  dark?: boolean;
  siteName?: string;
}) {
  const cleanTitle = title.trim() || siteName;
  const cleanSubtitle = (subtitle || "").trim();
  const displaySubtitle =
    cleanSubtitle.length > 155 ? `${cleanSubtitle.slice(0, 152).trimEnd()}...` : cleanSubtitle;
  const titleSize = cleanTitle.length > 52 ? 48 : cleanTitle.length > 32 ? 58 : 68;

  const bg = dark ? "#111111" : "#faf7f2";
  const fg = dark ? "#faf7f2" : "#1a1712";
  const muted = dark ? "#b9b2a7" : "#6b6358";
  const pillBg = dark ? "rgba(255,255,255,0.08)" : "#ffffff";
  const pillBorder = dark ? "rgba(255,255,255,0.18)" : "#e8e1d6";
  const accentBg = dark ? "#9c5b1f" : "#9c5b1f";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: bg,
          color: fg,
          fontFamily: "sans-serif",
        }}
      >
        {/* Top row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                width={84}
                height={84}
                alt=""
                style={{
                  borderRadius: 20,
                  background: "#ffffff",
                  objectFit: "contain",
                  padding: 8,
                  border: `2px solid ${pillBorder}`,
                }}
              />
            ) : initialLetter ? (
              <div
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 20,
                  background: accentBg,
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 40,
                  fontWeight: 700,
                }}
              >
                {initialLetter.slice(0, 1).toUpperCase()}
              </div>
            ) : null}

            <div
              style={{
                display: "flex",
                fontSize: 22,
                fontWeight: 700,
                color: dark ? "#e7b17c" : "#9c5b1f",
                textTransform: "uppercase",
                letterSpacing: 2.5,
              }}
            >
              {eyebrow}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 999,
              padding: "10px 22px",
              background: pillBg,
              border: `1.5px solid ${pillBorder}`,
              fontSize: 22,
              fontWeight: 700,
              color: fg,
            }}
          >
            {siteName}
          </div>
        </div>

        {/* Center copy */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              fontSize: titleSize,
              fontWeight: 700,
              letterSpacing: -1.5,
              lineHeight: 1.08,
            }}
          >
            {cleanTitle}
          </div>
          {displaySubtitle ? (
            <div style={{ display: "flex", fontSize: 28, color: muted, lineHeight: 1.4 }}>
              {displaySubtitle}
            </div>
          ) : null}
        </div>

        {/* Bottom pills */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {badges
              .filter(Boolean)
              .slice(0, 4)
              .map((badge) => (
                <div
                  key={badge}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    fontSize: 22,
                    fontWeight: 600,
                    padding: "10px 22px",
                    borderRadius: 999,
                    background: pillBg,
                    border: `1.5px solid ${pillBorder}`,
                    color: fg,
                  }}
                >
                  {badge}
                </div>
              ))}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 20,
              fontWeight: 600,
              color: dark ? "#e7b17c" : "#9c5b1f",
            }}
          >
            indishmarketer.com
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}

export function renderCompareOgCard({
  categoryName,
  tools,
  siteName = SITE_NAME,
}: {
  categoryName: string;
  tools: {
    name: string;
    rating: number | null;
    pricingLabel: string;
    logoDataUrl: string | null;
  }[];
  siteName?: string;
}) {
  const headline =
    tools.length >= 2
      ? tools
          .slice(0, 3)
          .map((t) => t.name)
          .join(" vs ") + (tools.length > 3 ? ` +${tools.length - 3}` : "")
      : `Compare ${categoryName}`;
  const headlineSize = headline.length > 48 ? 44 : headline.length > 30 ? 52 : 60;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 60,
          background: "#111111",
          color: "#faf7f2",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              fontWeight: 700,
              color: "#e7b17c",
              textTransform: "uppercase",
              letterSpacing: 2.5,
            }}
          >
            Side-by-Side Comparison · {categoryName}
          </div>
          <div
            style={{
              display: "flex",
              borderRadius: 999,
              padding: "10px 22px",
              background: "rgba(255,255,255,0.08)",
              border: "1.5px solid rgba(255,255,255,0.18)",
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            {siteName}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", fontSize: headlineSize, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.5 }}>
            {headline}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#b9b2a7" }}>
            Pricing, capabilities, fit, and honest limitations compared side by side.
          </div>
        </div>

        <div style={{ display: "flex", gap: 18 }}>
          {tools.slice(0, 4).map((tool) => (
            <div
              key={tool.name}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
                padding: 20,
                borderRadius: 20,
                background: "rgba(255,255,255,0.07)",
                border: "1.5px solid rgba(255,255,255,0.16)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {tool.logoDataUrl ? (
                  <img
                    src={tool.logoDataUrl}
                    width={48}
                    height={48}
                    alt=""
                    style={{ borderRadius: 12, background: "#ffffff", objectFit: "contain", padding: 4 }}
                  />
                ) : (
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      background: "#9c5b1f",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 24,
                      fontWeight: 700,
                    }}
                  >
                    {tool.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div style={{ display: "flex", fontSize: 24, fontWeight: 700 }}>
                  {tool.name.length > 18 ? `${tool.name.slice(0, 16)}…` : tool.name}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 19, color: "#e7b17c" }}>
                <span>{tool.pricingLabel}</span>
                {tool.rating != null ? <span>★ {Number(tool.rating).toFixed(1)}</span> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
