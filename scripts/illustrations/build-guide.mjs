// The free-guide popup's images, in the site's flat illustration style: a
// tall panel for beside the form (desktop) and a wide banner for above it
// (phones). The story in pictures: a pile of monthly bills crossed out, one
// system you own instead. Few words on purpose; the popup carries the copy.
//   node scripts/illustrations/build-guide.mjs
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { C, BG, box, circle, text, bar, browser, tag, sparkle, check, bgCloud } from "./kit.mjs";

const OUT = path.resolve("public/illustrations/guide");
fs.mkdirSync(OUT, { recursive: true });

const sky = (W, H) =>
  `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcecfd"/><stop offset="1" stop-color="#f8fbff"/></linearGradient></defs>` +
  `<rect width="${W}" height="${H}" fill="url(#g)"/>`;

// A monthly bill card with a price, crossed out.
const bill = (x, y, price, fill, rot) =>
  `<g transform="rotate(${rot} ${x + 110} ${y + 45})">` +
  box(x, y, 220, 90, C.white, { r: 18, shadow: 7 }) +
  circle(x + 42, y + 45, 20, fill, { sw: 4 }) + bar(x + 74, y + 30, 70, C.ink, 11) + bar(x + 74, y + 52, 50, C.grey, 9) +
  text(x + 200, y + 56, price, { size: 26, anchor: "end" }) +
  `<line x1="${x - 6}" y1="${y + 45}" x2="${x + 226}" y2="${y + 45}" stroke="${C.red}" stroke-width="8" stroke-linecap="round"/>` +
  `</g>`;

const system = (x, y, w, h) =>
  browser(x, y, w, h) +
  [0, 1, 2].map((i) =>
    box(x + 26, y + 80 + i * 62, w - 52, 46, i === 1 ? C.sky : C.paper, { shadow: 0, r: 12, sw: 4 }) +
    circle(x + 52, y + 103 + i * 62, 9, C.mint, { sw: 4 }) + bar(x + 74, y + 97 + i * 62, (w - 160) * (i === 1 ? 0.8 : 0.6), C.ink, 11)
  ).join("");

const arrowDown = (x, y, len = 70) =>
  `<path d="M${x} ${y} v${len}" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>` +
  `<path d="M${x - 16} ${y + len - 16} L${x} ${y + len} L${x + 16} ${y + len - 16}" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;

// Tall panel, 800 x 1400 (shown object-cover, top-anchored, ~0.5 ratio).
const panelW = 800, panelH = 1400;
const panel =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${panelW}" height="${panelH}" viewBox="0 0 ${panelW} ${panelH}">` +
  sky(panelW, panelH) + bgCloud(60, 80, 1.3) + bgCloud(560, 140, 1) + bgCloud(80, 1240, 1.5) + bgCloud(520, 1300, 1.2) +
  box(90, 110, 200, 56, C.white, { r: 28, shadow: 5, sw: 4 }) + text(190, 147, "FREE GUIDE", { size: 22, anchor: "middle", spacing: 1.5 }) +
  text(90, 260, "Stop renting", { size: 72, spacing: -2 }) +
  text(90, 340, "your tools.", { size: 72, spacing: -2, fill: C.blue }) +
  bill(110, 430, "$97", C.pink, -6) + bill(420, 470, "$49", C.sun, 5) + bill(150, 590, "$29", C.mint, 3) + bill(440, 630, "$99", C.sky, -4) +
  arrowDown(400, 780, 90) +
  system(150, 900, 500, 280) +
  check(640, 905, 46) +
  tag(250, 1220, "one small bill", C.sun, -5, 300) +
  sparkle(110, 860, 1.1, C.sun) + sparkle(700, 1120, 0.8, C.pink) +
  `</svg>`;

// Wide banner, 1200 x 420, for the phone popup.
const bW = 1200, bH = 420;
const banner =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${bW}" height="${bH}" viewBox="0 0 ${bW} ${bH}">` +
  sky(bW, bH) + bgCloud(40, 30, 1.1) + bgCloud(980, 300, 1.3) +
  box(60, 70, 200, 56, C.white, { r: 28, shadow: 5, sw: 4 }) + text(160, 107, "FREE GUIDE", { size: 22, anchor: "middle", spacing: 1.5 }) +
  text(60, 220, "Stop renting", { size: 66, spacing: -2 }) +
  text(60, 296, "your tools.", { size: 66, spacing: -2, fill: C.blue }) +
  bill(560, 90, "$97", C.pink, -6) + bill(600, 210, "$49", C.sun, 4) +
  `<path d="M850 200 h60" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><path d="M896 184 L912 200 L896 216" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
  system(930, 80, 230, 250).replace(/width="(\d+)"/g, (m) => m) +
  check(1150, 90, 34) +
  `</svg>`;

await sharp(Buffer.from(panel)).webp({ quality: 82, effort: 6 }).toFile(path.join(OUT, "panel.webp"));
await sharp(Buffer.from(banner)).webp({ quality: 82, effort: 6 }).toFile(path.join(OUT, "banner.webp"));
for (const f of ["panel.webp", "banner.webp"]) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024), "KB");
