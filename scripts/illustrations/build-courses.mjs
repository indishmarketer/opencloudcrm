// Course covers in the site's flat illustration style (1200 x 650, the
// frame the course cards and sales pages use). Output goes to
// public/illustrations/courses/<slug>.webp.
//   node scripts/illustrations/build-courses.mjs
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { C, BG, box, circle, text, bar, browser, tag, sparkle, coin, avatar, check, svg } from "./kit.mjs";

const W = 1200;
const H = 650;
const OUT = path.resolve("public/illustrations/courses");
fs.mkdirSync(OUT, { recursive: true });

const head = (lines, stickers) =>
  box(70, 80, 150, 52, C.white, { r: 26, shadow: 5, sw: 4 }) + text(145, 115, "COURSE", { size: 20, anchor: "middle", spacing: 1.5 }) +
  lines.map((l, i) => text(70, 230 + i * 74, l, { size: 66, spacing: -1.5, fill: i === lines.length - 1 ? C.blue : C.ink })).join("") +
  stickers.map(([label, fill, x, y, rot]) => tag(x, y, label, fill, rot, 0, 26)).join("") +
  text(70, 600, "Indish Marketer", { size: 24, weight: 700 });

const covers = {
  "build-your-own-system": svg(W, H, BG.sky,
    head(["Build your", "own system", "with AI"], [["14 lessons", C.sun, 70, 470, -4], ["one server", C.mint, 300, 480, 3]]) +
    box(640, 90, 360, 250, C.ink, { r: 20 }) +
    circle(668, 118, 7, C.red, { sw: 0 }) + circle(690, 118, 7, C.sun, { sw: 0 }) + circle(712, 118, 7, C.mint, { sw: 0 }) +
    text(668, 175, "> build my signup page", { size: 22, weight: 600, fill: C.white }) +
    text(668, 220, "✓ server ready", { size: 21, weight: 600, fill: C.mint }) +
    text(668, 256, "✓ page live", { size: 21, weight: 600, fill: C.mint }) +
    text(668, 292, "✓ email sending", { size: 21, weight: 600, fill: C.mint }) +
    browser(820, 300, 320, 270) + bar(850, 380, 180, C.ink, 14) + box(850, 410, 260, 46, C.paper, { shadow: 0, r: 10, sw: 4 }) + box(850, 474, 140, 46, C.blue, { shadow: 0, r: 23, sw: 4 }) +
    check(1120, 300, 40) + sparkle(1130, 120, 1, C.sun) + sparkle(760, 420, 0.8, C.pink)),

  "3-day-reddit-marketing-challenge": svg(W, H, BG.pink,
    head(["3-day Reddit", "marketing", "challenge"], [["3 days", C.sun, 70, 470, -4], ["14 lessons", C.mint, 250, 480, 3]]) +
    box(640, 100, 340, 300, C.white, { r: 22 }) +
    avatar(690, 150, 26, C.sun) + bar(730, 138, 150, C.ink, 12) + bar(730, 160, 100, C.grey, 10) +
    bar(670, 210, 270, C.ink, 16) + bar(670, 246, 240, C.pale, 12) + bar(670, 270, 200, C.pale, 12) +
    // upvote arrow and count
    `<path d="M690 330 l22 -26 l22 26 h-12 v22 h-20 v-22z" fill="${C.red}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>` +
    text(746, 352, "1.2k", { size: 26 }) +
    box(820, 326, 120, 40, C.paper, { shadow: 0, r: 20, sw: 4 }) + text(880, 353, "84 replies", { size: 18, anchor: "middle", weight: 700 }) +
    // comments turning into leads
    [0, 1].map((i) => box(890 + i * 40, 430 + i * 80, 230, 64, C.white, { r: 16, shadow: 6 }) + avatar(924 + i * 40, 462 + i * 80, 20, [C.sky, C.mint][i]) + bar(956 + i * 40, 450 + i * 80, 130, C.ink, 11) + bar(956 + i * 40, 472 + i * 80, 90, C.grey, 9)).join("") +
    tag(660, 450, "new lead", C.mint, -6, 0, 26) + sparkle(1120, 110, 1, C.sun)),

  "medium-writing-monetization-challenge": svg(W, H, BG.sun,
    head(["Write and", "earn on", "Medium"], [["41 lessons", C.pink, 70, 470, -4], ["with AI", C.mint, 270, 480, 3]]) +
    `<g transform="rotate(-3 840 320)">` + box(670, 90, 330, 440, C.white, { r: 16 }) +
    bar(710, 150, 230, C.ink, 18) + bar(710, 182, 170, C.ink, 18) +
    avatar(726, 238, 20, C.sky) + bar(756, 232, 110, C.grey, 10) +
    Array.from({ length: 6 }, (_, i) => bar(710, 290 + i * 30, i % 3 === 2 ? 180 : 250, C.pale, 11)).join("") +
    // claps
    circle(730, 480, 22, C.sun, { sw: 4 }) + text(730, 488, "👏", { size: 22, anchor: "middle" }) + text(764, 490, "2.4k", { size: 24 }) + `</g>` +
    coin(1060, 200, "$", 36) + coin(1110, 300, "$", 30) + coin(1050, 390, "$", 26) +
    `<path d="M1000 560 L1060 520 L1100 535 L1160 470" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
    sparkle(1130, 110, 1, C.pink)),
};

for (const [slug, markup] of Object.entries(covers)) {
  const file = path.join(OUT, `${slug}.webp`);
  await sharp(Buffer.from(markup)).webp({ quality: 84, effort: 6 }).toFile(file);
  console.log(slug, Math.round(fs.statSync(file).size / 1024), "KB");
}
