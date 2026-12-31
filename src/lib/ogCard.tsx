/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/config/brand";

export const OG_SIZE = { width: 1200, height: 630 };

/** The 1200x630 social card behind /api/og/card (dynamicOgCardUrl). */
export function renderOgCard({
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
