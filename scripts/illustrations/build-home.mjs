// Draws the homepage card illustrations as SVG and renders them to WebP in
// public/illustrations/home/. Flat, playful product-UI style: thick navy
// outlines, hard offset shadows, a bright sky-led palette. Every picture
// shows the specific point its card makes, not generic "tech".
//   node scripts/illustrations/build-home.mjs
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const W = 1200;
const H = 650;
const OUT = path.resolve("public/illustrations/home");
fs.mkdirSync(OUT, { recursive: true });

const C = {
  ink: "#0e1b2e",
  sky: "#8ec5ff",
  blue: "#2667cf",
  sun: "#ffd84d",
  pink: "#ff9ecf",
  mint: "#7fe0b8",
  white: "#ffffff",
  paper: "#f8fbff",
  red: "#ff6b5e",
};
const BG = { sky: "#dcecfd", sun: "#fff1bf", pink: "#ffe1ef", mint: "#d6f5e8" };
const FONT = "Inter, 'Segoe UI', Arial, sans-serif";

// ---- primitives -----------------------------------------------------------
const box = (x, y, w, h, fill, { r = 18, shadow = 10, sw = 5 } = {}) =>
  (shadow ? `<rect x="${x + shadow}" y="${y + shadow}" width="${w}" height="${h}" rx="${r}" fill="${C.ink}"/>` : "") +
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${C.ink}" stroke-width="${sw}"/>`;
const circle = (cx, cy, r, fill, { shadow = 0, sw = 5 } = {}) =>
  (shadow ? `<circle cx="${cx + shadow}" cy="${cy + shadow}" r="${r}" fill="${C.ink}"/>` : "") +
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${C.ink}" stroke-width="${sw}"/>`;
const text = (x, y, s, { size = 30, weight = 800, fill = C.ink, anchor = "start" } = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${s}</text>`;
const line = (x1, y1, x2, y2, { color = C.ink, sw = 5 } = {}) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
const bar = (x, y, w, fill = C.ink, h = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
const browser = (x, y, w, h, fill = C.white) =>
  box(x, y, w, h, fill) +
  `<path d="M${x} ${y + 52}h${w}" stroke="${C.ink}" stroke-width="5"/>` +
  circle(x + 30, y + 26, 8, C.red, { sw: 4 }) + circle(x + 56, y + 26, 8, C.sun, { sw: 4 }) + circle(x + 82, y + 26, 8, C.mint, { sw: 4 });
// A price tag sticker, tilted.
const tag = (x, y, label, fill = C.sun, rot = -8, w = 220) =>
  `<g transform="rotate(${rot} ${x + w / 2} ${y + 35})">` +
  box(x, y, w, 70, fill, { r: 35, shadow: 7 }) +
  text(x + w / 2, y + 47, label, { size: 32, anchor: "middle" }) +
  `</g>`;
// Little sparkle / burst marks for life.
const sparkle = (x, y, s = 1, fill = C.sun) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -26 L7 -7 L26 0 L7 7 L0 26 L-7 7 L-26 0 L-7 -7Z" fill="${fill}" stroke="${C.ink}" stroke-width="${4 / s}" stroke-linejoin="round"/>`;
const coin = (x, y, label = "₹") => circle(x, y, 26, C.sun, { shadow: 5, sw: 4 }) + text(x, y + 10, label, { size: 28, anchor: "middle" });
const avatar = (cx, cy, r, fill) =>
  circle(cx, cy, r, fill) +
  `<circle cx="${cx}" cy="${cy - r * 0.22}" r="${r * 0.32}" fill="${C.white}" stroke="${C.ink}" stroke-width="4"/>` +
  `<path d="M${cx - r * 0.55} ${cy + r * 0.62}a${r * 0.55} ${r * 0.48} 0 0 1 ${r * 1.1} 0" fill="${C.white}" stroke="${C.ink}" stroke-width="4"/>`;
// Soft background clouds so each tile belongs to the sky theme.
const bgCloud = (x, y, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 40a30 30 0 0 1 30-30a42 42 0 0 1 78-6a32 32 0 0 1 40 36z" fill="#ffffff" opacity="0.7"/>`;

const svg = (bg, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<rect width="${W}" height="${H}" fill="${bg}"/>` +
  bgCloud(60, 40, 1.2) + bgCloud(960, 520, 1.4) + bgCloud(1000, 60, 0.9) +
  body +
  `</svg>`;

// ---- the nine pictures ----------------------------------------------------
const pictures = {
  // You wanted a landing page. You got forty features you never open.
  "funnel-builder": svg(BG.sky,
    browser(250, 110, 700, 430) +
    // sidebar crammed with menu items
    `<rect x="250" y="162" width="210" height="378" fill="${C.paper}"/>` + line(460, 162, 460, 540) +
    Array.from({ length: 13 }, (_, i) => bar(280, 186 + i * 26, i % 3 === 0 ? 120 : 150, i === 0 ? C.blue : "#b8c6d9", 10)).join("") +
    // the one tiny landing page they wanted
    box(520, 200, 380, 280, C.white, { shadow: 0, r: 14, sw: 4 }) +
    bar(560, 240, 220, C.ink, 18) + bar(560, 274, 280, "#b8c6d9", 10) + bar(560, 296, 240, "#b8c6d9", 10) +
    box(560, 336, 160, 52, C.blue, { shadow: 0, r: 26, sw: 4 }) +
    tag(760, 74, "40 features", C.pink, 8, 250) +
    tag(140, 470, "$297/mo", C.sun, -10)),

  // Priced like a sales team uses it. It's just you and a few hundred contacts.
  crm: svg(BG.sun,
    box(330, 230, 470, 250, C.white, { r: 22 }) +
    box(300, 190, 470, 250, C.white, { r: 22 }) +
    box(270, 150, 470, 250, C.white, { r: 22 }) +
    avatar(350, 240, 46, C.sky) +
    bar(420, 215, 220, C.ink, 18) + bar(420, 250, 160, "#b8c6d9", 12) +
    bar(310, 320, 380, "#e4ebf4", 14) + bar(310, 350, 300, "#e4ebf4", 14) +
    // seat pricing card
    box(800, 150, 250, 300, C.blue, { r: 22 }) +
    text(925, 220, "10 seats", { size: 34, fill: C.white, anchor: "middle" }) +
    Array.from({ length: 10 }, (_, i) => circle(850 + (i % 5) * 38, 270 + Math.floor(i / 5) * 46, 14, i === 0 ? C.sun : C.white, { sw: 4 })).join("") +
    text(925, 410, "you use 1", { size: 28, weight: 700, fill: C.white, anchor: "middle" }) +
    tag(160, 460, "$99/seat", C.pink, -9)),

  // Billed on list size, not on how many emails you actually send.
  "email-tool": svg(BG.pink,
    // envelope
    box(220, 190, 360, 250, C.white, { r: 18 }) +
    `<path d="M220 210 L400 340 L580 210" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>` +
    text(400, 520, "1 email sent", { size: 30, anchor: "middle" }) +
    // list-size meter climbing
    box(680, 130, 300, 360, C.white, { r: 22 }) +
    text(830, 185, "List size", { size: 28, anchor: "middle" }) +
    [80, 130, 190, 250].map((h, i) => box(720 + i * 64, 450 - h, 44, h, i === 3 ? C.red : C.sky, { shadow: 0, r: 10, sw: 4 })).join("") +
    tag(760, 500, "Bill: $$$", C.sun, 7, 230) +
    sparkle(1040, 140, 1, C.sun)),

  // Another plan, another per-message markup on top of what Meta already charges.
  whatsapp: svg(BG.mint,
    box(430, 70, 340, 520, C.white, { r: 46 }) +
    `<rect x="560" y="92" width="80" height="14" rx="7" fill="${C.ink}"/>` +
    box(462, 150, 220, 70, C.paper, { shadow: 0, r: 22, sw: 4 }) + bar(486, 178, 160, "#b8c6d9", 12) +
    box(518, 250, 220, 70, C.mint, { shadow: 0, r: 22, sw: 4 }) + bar(542, 278, 160, C.ink, 12) +
    box(462, 350, 220, 70, C.paper, { shadow: 0, r: 22, sw: 4 }) + bar(486, 378, 140, "#b8c6d9", 12) +
    box(518, 450, 220, 70, C.mint, { shadow: 0, r: 22, sw: 4 }) + bar(542, 478, 170, C.ink, 12) +
    // a markup coin on every message
    coin(790, 260, "+") + coin(400, 360, "+") + coin(790, 460, "+") + coin(400, 170, "+") +
    tag(820, 90, "+ markup", C.pink, 9, 230) +
    tag(120, 480, "Meta fee", C.sun, -8)),

  // Per-minute pricing with a platform fee stacked on the model cost.
  "voice-agent": svg(BG.sky,
    box(200, 180, 520, 280, C.white, { r: 26 }) +
    // waveform
    Array.from({ length: 17 }, (_, i) => {
      const h = [30, 70, 120, 60, 150, 90, 40, 110, 170, 80, 130, 50, 100, 140, 60, 90, 35][i];
      return `<rect x="${240 + i * 26}" y="${320 - h / 2}" width="14" height="${h}" rx="7" fill="${i % 4 === 0 ? C.blue : C.ink}"/>`;
    }).join("") +
    // per-minute timer
    circle(860, 250, 90, C.white, { shadow: 9 }) +
    `<path d="M860 250 L860 190" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><path d="M860 250 L905 275" stroke="${C.red}" stroke-width="7" stroke-linecap="round"/>` +
    circle(860, 250, 10, C.ink, { sw: 0 }) +
    text(860, 380, "per minute", { size: 30, anchor: "middle" }) +
    // fee stacked on cost
    box(780, 420, 160, 50, C.sky, { r: 12, shadow: 6 }) + text(860, 455, "model", { size: 24, anchor: "middle" }) +
    box(790, 470, 140, 50, C.pink, { r: 12, shadow: 6 }) + text(860, 505, "+ fee", { size: 24, anchor: "middle" }) +
    sparkle(160, 140, 0.9, C.sun)),

  // A whole subscription so people can email you and you can reply.
  "support-tool": svg(BG.sun,
    browser(230, 100, 740, 450) +
    text(270, 200, "Inbox", { size: 36 }) +
    [0, 1, 2, 3].map((i) =>
      box(270, 230 + i * 74, 660, 58, i === 0 ? C.sky : C.white, { shadow: 0, r: 14, sw: 4 }) +
      circle(305, 259 + i * 74, 14, i === 0 ? C.white : C.sky, { sw: 4 }) +
      bar(335, 252 + i * 74, 260, i === 0 ? C.ink : "#b8c6d9", 12) +
      bar(800, 252 + i * 74, 90, "#b8c6d9", 12)
    ).join("") +
    tag(820, 60, "$49/agent", C.pink, 8, 240) +
    tag(110, 480, "just reply", C.mint, -9, 230)),

  // One VPS in your name. Everything runs on it and nobody can shut it down.
  server: svg(BG.mint,
    box(420, 140, 360, 330, C.white, { r: 26 }) +
    [0, 1, 2].map((i) =>
      box(450, 175 + i * 90, 300, 66, i === 1 ? C.sky : C.paper, { shadow: 0, r: 14, sw: 4 }) +
      circle(490, 208 + i * 90, 11, C.mint, { sw: 4 }) +
      bar(520, 202 + i * 90, 120, C.ink, 12) + bar(660, 202 + i * 90, 60, "#b8c6d9", 12)
    ).join("") +
    // a name plate: it's yours
    `<g transform="rotate(-6 600 520)">` + box(470, 490, 260, 66, C.sun, { r: 33, shadow: 7 }) + text(600, 534, "your name", { size: 30, anchor: "middle" }) + `</g>` +
    circle(820, 150, 44, C.mint, { shadow: 7 }) +
    `<path d="M800 150 L815 166 L842 136" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
    sparkle(340, 200, 1, C.sun) + sparkle(880, 420, 0.8, C.pink)),

  // You pay for what you use. Send a hundred emails, pay for a hundred.
  "api-keys": svg(BG.sky,
    // key ring with three keys
    circle(400, 230, 70, "none", { sw: 9 }) +
    [[-40, C.sun], [0, C.pink], [40, C.mint]].map(([rot, fill]) =>
      `<g transform="rotate(${rot} 400 300)">` +
      circle(400, 330, 34, fill, { shadow: 6 }) + `<circle cx="400" cy="330" r="11" fill="${BG.sky}" stroke="${C.ink}" stroke-width="4"/>` +
      `<rect x="390" y="362" width="20" height="150" rx="6" fill="${fill}" stroke="${C.ink}" stroke-width="5"/>` +
      `<rect x="410" y="455" width="28" height="16" rx="4" fill="${fill}" stroke="${C.ink}" stroke-width="5"/><rect x="410" y="485" width="20" height="16" rx="4" fill="${fill}" stroke="${C.ink}" stroke-width="5"/>` +
      `</g>`
    ).join("") +
    // usage receipt
    `<g transform="rotate(4 820 330)">` +
    box(680, 120, 280, 410, C.white, { r: 14 }) +
    text(820, 180, "Usage", { size: 32, anchor: "middle" }) +
    line(710, 205, 930, 205, { sw: 4 }) +
    text(710, 255, "100 emails", { size: 26, weight: 700 }) + text(930, 255, "$0.10", { size: 26, anchor: "end" }) +
    text(710, 305, "1 site", { size: 26, weight: 700 }) + text(930, 305, "$0.00", { size: 26, anchor: "end" }) +
    line(710, 340, 930, 340, { sw: 4 }) +
    text(710, 390, "Total", { size: 30 }) + text(930, 390, "$0.10", { size: 30, anchor: "end" }) +
    box(720, 430, 200, 60, C.mint, { shadow: 0, r: 30, sw: 4 }) + text(820, 470, "no seats", { size: 26, anchor: "middle" }) +
    `</g>`),

  // You say what you want in plain English and it builds it.
  "ai-agent": svg(BG.pink,
    box(190, 120, 600, 400, C.ink, { r: 22 }) +
    circle(225, 150, 8, C.red, { sw: 0 }) + circle(251, 150, 8, C.sun, { sw: 0 }) + circle(277, 150, 8, C.mint, { sw: 0 }) +
    text(225, 230, "&gt; build me a landing page", { size: 28, weight: 600, fill: C.white }) +
    text(225, 280, "  with a signup form", { size: 28, weight: 600, fill: C.white }) +
    text(225, 350, "✓ page created", { size: 26, weight: 600, fill: C.mint }) +
    text(225, 395, "✓ form connected", { size: 26, weight: 600, fill: C.mint }) +
    text(225, 440, "✓ live", { size: 26, weight: 600, fill: C.mint }) +
    `<rect x="225" y="470" width="18" height="30" fill="${C.sky}"/>` +
    // the page it built
    browser(700, 210, 340, 300) +
    bar(730, 290, 200, C.ink, 16) + bar(730, 320, 260, "#b8c6d9", 10) +
    box(730, 350, 280, 44, C.paper, { shadow: 0, r: 10, sw: 4 }) +
    box(730, 410, 150, 48, C.blue, { shadow: 0, r: 24, sw: 4 }) +
    sparkle(1070, 190, 1, C.sun) + sparkle(660, 110, 0.7, C.sky)),
};

for (const [name, markup] of Object.entries(pictures)) {
  const file = path.join(OUT, `${name}.webp`);
  await sharp(Buffer.from(markup)).webp({ quality: 82, effort: 6 }).toFile(file);
  console.log(name.padEnd(15), Math.round(fs.statSync(file).size / 1024), "KB");
}
