import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/** One branded Open Graph card for every server-directory page, so links shared on
 * WhatsApp, LinkedIn, Facebook and X show the page's own title, price and specs. */
export function serverOgImage({ eyebrow, title, subtitle, stats = [], logoUrl }: { eyebrow: string; title: string; subtitle?: string; stats?: string[]; logoUrl?: string | null }) {
  // Satori only decodes PNG/JPEG reliably; skip other logo formats rather than fail the card.
  if (logoUrl && !/\.(png|jpe?g)(\?|$)/i.test(logoUrl)) logoUrl = null;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#faf7f2", color: "#1a1712", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {logoUrl ? <img src={logoUrl} width={72} height={72} style={{ borderRadius: 16, objectFit: "contain", background: "#fff", border: "2px solid #e8e1d6", padding: 6 }} alt="" /> : null}
        <div style={{ display: "flex", fontSize: 26, fontWeight: 600, color: "#9c5b1f", textTransform: "uppercase", letterSpacing: 2 }}>{eyebrow}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", fontSize: title.length > 40 ? 64 : 80, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>{title}</div>
        {subtitle ? <div style={{ display: "flex", fontSize: 30, color: "#6b6358", lineHeight: 1.4 }}>{subtitle.length > 140 ? subtitle.slice(0, 137) + "..." : subtitle}</div> : null}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 14 }}>
          {stats.slice(0, 4).map((s) => <div key={s} style={{ display: "flex", fontSize: 24, fontWeight: 600, padding: "12px 22px", borderRadius: 999, background: "#fff", border: "2px solid #e8e1d6" }}>{s}</div>)}
        </div>
        <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: "#9c5b1f" }}>Indish Marketer</div>
      </div>
    </div>,
    OG_SIZE,
  );
}
