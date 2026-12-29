// Shared drawing kit for the site's flat, playful illustrations: thick navy
// outlines, hard offset shadows and a bright sky-led palette. Every function
// returns an SVG fragment string, so a picture is just concatenated markup
// rendered to WebP with sharp.

export const C = {
  ink: "#0e1b2e",
  sky: "#8ec5ff",
  blue: "#2667cf",
  sun: "#ffd84d",
  pink: "#ff9ecf",
  mint: "#7fe0b8",
  white: "#ffffff",
  paper: "#f8fbff",
  red: "#ff6b5e",
  grey: "#b8c6d9",
  pale: "#e4ebf4",
};
export const BG = { sky: "#dcecfd", sun: "#fff1bf", pink: "#ffe1ef", mint: "#d6f5e8" };
export const FONT = "Inter, 'Segoe UI', Arial, sans-serif";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const box = (x, y, w, h, fill, { r = 18, shadow = 10, sw = 5 } = {}) =>
  (shadow ? `<rect x="${x + shadow}" y="${y + shadow}" width="${w}" height="${h}" rx="${r}" fill="${C.ink}"/>` : "") +
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${C.ink}" stroke-width="${sw}"/>`;
export const circle = (cx, cy, r, fill, { shadow = 0, sw = 5 } = {}) =>
  (shadow ? `<circle cx="${cx + shadow}" cy="${cy + shadow}" r="${r}" fill="${C.ink}"/>` : "") +
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${C.ink}" stroke-width="${sw}"/>`;
export const text = (x, y, s, { size = 30, weight = 800, fill = C.ink, anchor = "start", spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${spacing}">${esc(s)}</text>`;
export const line = (x1, y1, x2, y2, { color = C.ink, sw = 5 } = {}) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
export const bar = (x, y, w, fill = C.ink, h = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
export const browser = (x, y, w, h, fill = C.white) =>
  box(x, y, w, h, fill) +
  `<path d="M${x} ${y + 52}h${w}" stroke="${C.ink}" stroke-width="5"/>` +
  circle(x + 30, y + 26, 8, C.red, { sw: 4 }) + circle(x + 56, y + 26, 8, C.sun, { sw: 4 }) + circle(x + 82, y + 26, 8, C.mint, { sw: 4 });
/** A tilted pill sticker. Width follows the label unless given. */
export const tag = (x, y, label, fill = C.sun, rot = -8, w = 0, size = 32) => {
  const width = w || Math.round(label.length * size * 0.6 + 56);
  return `<g transform="rotate(${rot} ${x + width / 2} ${y + 35})">` +
    box(x, y, width, 70, fill, { r: 35, shadow: 7 }) +
    text(x + width / 2, y + 47, label, { size, anchor: "middle" }) +
    `</g>`;
};
export const sparkle = (x, y, s = 1, fill = C.sun) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -26 L7 -7 L26 0 L7 7 L0 26 L-7 7 L-26 0 L-7 -7Z" fill="${fill}" stroke="${C.ink}" stroke-width="${4 / s}" stroke-linejoin="round"/>`;
export const coin = (x, y, label = "₹", r = 26) => circle(x, y, r, C.sun, { shadow: 5, sw: 4 }) + text(x, y + r * 0.38, label, { size: r * 1.05, anchor: "middle" });
export const avatar = (cx, cy, r, fill) =>
  circle(cx, cy, r, fill) +
  `<circle cx="${cx}" cy="${cy - r * 0.22}" r="${r * 0.32}" fill="${C.white}" stroke="${C.ink}" stroke-width="4"/>` +
  `<path d="M${cx - r * 0.55} ${cy + r * 0.62}a${r * 0.55} ${r * 0.48} 0 0 1 ${r * 1.1} 0" fill="${C.white}" stroke="${C.ink}" stroke-width="4"/>`;
export const star = (cx, cy, r, fill = C.sun) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>`;
};
export const check = (cx, cy, r = 40, fill = C.mint) =>
  circle(cx, cy, r, fill, { shadow: 6 }) +
  `<path d="M${cx - r * 0.45} ${cy} L${cx - r * 0.1} ${cy + r * 0.36} L${cx + r * 0.5} ${cy - r * 0.32}" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
export const bgCloud = (x, y, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 40a30 30 0 0 1 30-30a42 42 0 0 1 78-6a32 32 0 0 1 40 36z" fill="#ffffff" opacity="0.7"/>`;

export const svg = (W, H, bg, body, clouds = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<rect width="${W}" height="${H}" fill="${bg}"/>` +
  (clouds ? bgCloud(60, 40, 1.2) + bgCloud(W - 240, H - 130, 1.4) + bgCloud(W - 200, 60, 0.9) : "") +
  body +
  `</svg>`;
