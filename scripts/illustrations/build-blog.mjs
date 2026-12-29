// Blog featured images in the site's flat illustration style: a category
// sticker and a short headline on the left, a picture of the post's actual
// subject on the right. Renders to OUT_DIR (default: <tmp>/blog-covers);
// copy the results into public/illustrations/blog/, which the site serves.
//   POSTS_FILE=posts.txt node scripts/illustrations/build-blog.mjs [slug ...]
// POSTS_FILE holds one "slug|category" line per post (see README.md).
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { C, BG, box, circle, text, line, bar, browser, tag, sparkle, coin, avatar, star, check, svg } from "./kit.mjs";

const W = 1200;
const H = 650;
const OUT = path.resolve(process.env.OUT_DIR || path.join(os.tmpdir(), "blog-covers"));
fs.mkdirSync(OUT, { recursive: true });

const CATEGORY = {
  "ai-automation": ["AI automation", BG.sky],
  "ai-video-content": ["AI video", BG.pink],
  "tool-reviews": ["Tool review", BG.sun],
  "whatsapp-marketing": ["WhatsApp", BG.mint],
  "make-money-online": ["Make money", BG.sun],
  "gohighlevel-crm": ["GoHighLevel", BG.sky],
  "anti-detect-browsers": ["Anti-detect", BG.mint],
  "affiliate-reviews": ["Honest review", BG.pink],
};

// ---- subject pictures: each draws inside the right-hand area -------------
// (x 620-1150, y 70-600)
const M = {
  vs: (a, b) =>
    box(640, 150, 210, 300, C.white, { r: 24 }) + circle(745, 250, 52, C.sky, { sw: 5 }) + text(745, 268, a[0], { size: 48, anchor: "middle" }) +
    text(745, 370, a, { size: 30, anchor: "middle" }) + bar(680, 400, 130, C.grey, 12) +
    box(920, 190, 210, 300, C.white, { r: 24 }) + circle(1025, 290, 52, C.pink, { sw: 5 }) + text(1025, 308, b[0], { size: 48, anchor: "middle" }) +
    text(1025, 410, b, { size: 30, anchor: "middle" }) + bar(960, 440, 130, C.grey, 12) +
    circle(885, 330, 46, C.sun, { shadow: 7 }) + text(885, 345, "VS", { size: 34, anchor: "middle" }),

  video: (label) =>
    box(640, 130, 500, 320, C.white, { r: 24 }) +
    `<rect x="664" y="154" width="452" height="230" rx="14" fill="${C.sky}" stroke="${C.ink}" stroke-width="4"/>` +
    avatar(890, 262, 64, C.pink) +
    circle(1060, 340, 30, C.white, { sw: 4 }) + `<path d="M1052 326 L1074 340 L1052 354Z" fill="${C.ink}"/>` +
    bar(670, 410, 300, C.ink, 12) + bar(670, 410, 140, C.blue, 12) +
    (label ? tag(700, 480, label, C.sun, -6) : "") + sparkle(1120, 110, 0.9, C.sun),

  terminal: (cmd, lines) =>
    box(640, 120, 500, 360, C.ink, { r: 22 }) +
    circle(672, 150, 8, C.red, { sw: 0 }) + circle(698, 150, 8, C.sun, { sw: 0 }) + circle(724, 150, 8, C.mint, { sw: 0 }) +
    text(672, 220, `> ${cmd}`, { size: 26, weight: 600, fill: C.white }) +
    lines.map((l, i) => text(672, 280 + i * 46, `✓ ${l}`, { size: 24, weight: 600, fill: C.mint })).join("") +
    `<rect x="672" y="${300 + lines.length * 46}" width="16" height="28" fill="${C.sky}"/>` +
    sparkle(1130, 110, 1, C.sun),

  phone: () =>
    box(780, 90, 240, 470, C.white, { r: 40 }) + `<rect x="870" y="110" width="60" height="12" rx="6" fill="${C.ink}"/>` +
    box(806, 150, 188, 120, C.sky, { shadow: 0, r: 16, sw: 4 }) + circle(900, 210, 30, C.sun, { sw: 4 }) +
    bar(810, 300, 150, C.ink, 14) + bar(810, 330, 180, C.grey, 10) + bar(810, 350, 120, C.grey, 10) +
    box(810, 390, 180, 54, C.blue, { shadow: 0, r: 27, sw: 4 }) +
    [0, 1, 2].map((i) => box(810 + i * 64, 470, 52, 52, [C.pink, C.mint, C.sun][i], { shadow: 0, r: 14, sw: 4 })).join("") +
    sparkle(700, 160, 1, C.pink) + sparkle(1080, 420, 0.8, C.sun),

  repos: () =>
    [0, 1, 2].map((i) =>
      box(660 + i * 20, 130 + i * 120, 440, 100, C.white, { r: 18 }) +
      circle(705 + i * 20, 180 + i * 120, 22, [C.sky, C.pink, C.mint][i], { sw: 4 }) +
      bar(745 + i * 20, 168 + i * 120, 200, C.ink, 14) + bar(745 + i * 20, 194 + i * 120, 140, C.grey, 10) +
      star(1040 + i * 20, 176 + i * 120, 18) + text(1066 + i * 20, 186 + i * 120, "", { size: 22 })
    ).join("") +
    tag(700, 500, "free forever", C.mint, -6),

  leads: () =>
    // magnet pulling contact cards
    `<path d="M700 200 v120 a80 80 0 0 0 160 0 v-120" fill="none" stroke="${C.red}" stroke-width="44"/>` +
    `<path d="M700 200 v120 a80 80 0 0 0 160 0 v-120" fill="none" stroke="${C.ink}" stroke-width="5"/>` +
    `<rect x="678" y="170" width="44" height="40" fill="${C.pale}" stroke="${C.ink}" stroke-width="5"/><rect x="838" y="170" width="44" height="40" fill="${C.pale}" stroke="${C.ink}" stroke-width="5"/>` +
    [0, 1, 2].map((i) =>
      box(930, 150 + i * 120, 200, 86, C.white, { r: 16, shadow: 7 }) + avatar(972, 193 + i * 120, 24, [C.sky, C.pink, C.sun][i]) +
      bar(1008, 180 + i * 120, 100, C.ink, 12) + bar(1008, 202 + i * 120, 70, C.grey, 10)
    ).join("") +
    tag(660, 470, "1000+ leads", C.sun, -6),

  server: () =>
    box(720, 250, 360, 260, C.white, { r: 24 }) +
    [0, 1, 2].map((i) => box(745, 275 + i * 72, 310, 54, i === 1 ? C.sky : C.paper, { shadow: 0, r: 12, sw: 4 }) + circle(775, 302 + i * 72, 10, C.mint, { sw: 4 }) + bar(800, 296 + i * 72, 150, C.ink, 12)).join("") +
    [["WordPress", C.pink, 650, 110], ["n8n", C.sun, 860, 80], ["Ghost", C.mint, 1000, 140]].map(([l, f, x, y]) => tag(x, y, l, f, -5)).join(""),

  chat: () =>
    box(760, 80, 300, 490, C.white, { r: 44 }) + `<rect x="880" y="100" width="60" height="12" rx="6" fill="${C.ink}"/>` +
    box(786, 150, 200, 62, C.paper, { shadow: 0, r: 20, sw: 4 }) + bar(806, 176, 150, C.grey, 12) +
    box(836, 236, 200, 62, C.mint, { shadow: 0, r: 20, sw: 4 }) + bar(856, 262, 150, C.ink, 12) +
    box(786, 322, 200, 62, C.paper, { shadow: 0, r: 20, sw: 4 }) + bar(806, 348, 120, C.grey, 12) +
    box(836, 408, 200, 62, C.mint, { shadow: 0, r: 20, sw: 4 }) + bar(856, 434, 160, C.ink, 12) +
    tag(640, 470, "auto-reply", C.sun, -8) + sparkle(1110, 140, 1, C.pink),

  voice: () =>
    box(640, 170, 500, 230, C.white, { r: 26 }) +
    Array.from({ length: 15 }, (_, i) => {
      const h = [30, 70, 120, 60, 150, 90, 40, 110, 160, 80, 130, 50, 100, 70, 35][i];
      return `<rect x="${680 + i * 29}" y="${285 - h / 2}" width="15" height="${h}" rx="7.5" fill="${i % 4 === 0 ? C.blue : C.ink}"/>`;
    }).join("") +
    circle(700, 470, 46, C.mint, { shadow: 7 }) +
    `<path d="M686 452 q-6 18 8 34 q14 14 30 6 l-6 -12 q-10 4 -18 -6 q-8 -10 -2 -20z" fill="${C.ink}"/>` +
    tag(780, 450, "answers 24/7", C.sun, -5),

  profiles: () =>
    [0, 1, 2].map((i) =>
      browser(660 + i * 50, 110 + i * 110, 380, 230) + avatar(760 + i * 50, 250 + i * 110, 40, [C.sky, C.pink, C.sun][i]) +
      bar(820 + i * 50, 230 + i * 110, 160, C.ink, 14) + bar(820 + i * 50, 258 + i * 110, 110, C.grey, 10)
    ).join("") +
    sparkle(1120, 120, 1, C.pink),

  money: (label) =>
    box(690, 230, 330, 230, C.blue, { r: 30 }) + box(940, 300, 110, 90, C.sky, { r: 20, shadow: 0 }) + circle(980, 345, 14, C.white, { sw: 4 }) +
    coin(760, 170, label || "₹", 34) + coin(860, 140, label || "₹", 30) + coin(960, 180, label || "₹", 28) +
    `<path d="M700 560 L800 510 L870 535 L1010 470" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M985 462 L1018 466 L1008 498" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` +
    sparkle(1110, 140, 1, C.sun),

  review: (verdict) =>
    box(660, 140, 380, 300, C.white, { r: 24 }) +
    avatar(720, 210, 34, C.sky) + bar(770, 196, 180, C.ink, 14) + bar(770, 222, 120, C.grey, 10) +
    [0, 1, 2, 3, 4].map((i) => star(712 + i * 52, 290, 20, i < 3 ? C.sun : C.white)).join("") +
    bar(690, 340, 310, C.pale, 14) + bar(690, 370, 260, C.pale, 14) +
    // magnifier
    circle(1030, 420, 70, "rgba(142,197,255,0.35)", { sw: 9 }) +
    `<line x1="1080" y1="470" x2="1135" y2="525" stroke="${C.ink}" stroke-width="22" stroke-linecap="round"/>` +
    (verdict ? tag(680, 480, verdict, C.pink, -7) : ""),

  utm: () =>
    box(640, 200, 500, 90, C.white, { r: 45 }) + text(690, 258, "site.com/?utm_source=", { size: 28, weight: 700 }) +
    tag(660, 340, "source", C.sun, -6) + tag(860, 330, "medium", C.pink, 5) + tag(740, 440, "campaign", C.mint, -3) +
    check(1080, 470, 44),

  googleReviews: () =>
    box(660, 140, 460, 150, C.white, { r: 22 }) + text(700, 205, "4.9", { size: 56 }) +
    [0, 1, 2, 3, 4].map((i) => star(820 + i * 54, 190, 22)).join("") + bar(700, 240, 300, C.grey, 12) +
    box(700, 330, 400, 110, C.white, { r: 20 }) + avatar(750, 385, 30, C.pink) + bar(800, 368, 200, C.ink, 12) + bar(800, 394, 260, C.grey, 10) +
    tag(680, 480, "auto request", C.mint, -6),

  agents: () =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const x = 680 + (i % 4) * 115, y = 150 + Math.floor(i / 4) * 170;
      const f = [C.sky, C.pink, C.sun, C.mint][i % 4];
      return box(x, y, 90, 110, C.white, { r: 18, shadow: 6 }) + `<rect x="${x + 15}" y="${y + 20}" width="60" height="44" rx="12" fill="${f}" stroke="${C.ink}" stroke-width="4"/>` +
        circle(x + 33, y + 42, 6, C.ink, { sw: 0 }) + circle(x + 57, y + 42, 6, C.ink, { sw: 0 }) + bar(x + 22, y + 80, 46, C.grey, 10);
    }).join("") + tag(700, 500, "no payroll", C.sun, -6),

  pipeline: () =>
    box(640, 130, 500, 380, C.white, { r: 24 }) +
    [0, 1, 2].map((c) =>
      text(670 + c * 160, 180, ["New", "Booked", "Won"][c], { size: 24 }) +
      [0, 1, 2 - c].filter((_, j) => j <= 2 - c).map((_, j) => box(668 + c * 160, 205 + j * 90, 130, 70, [C.sky, C.sun, C.mint][c], { shadow: 0, r: 12, sw: 4 }) + bar(684 + c * 160, 232 + j * 90, 90, C.ink, 10)).join("")
    ).join("") + sparkle(1120, 110, 1, C.pink),

  people: () =>
    [0, 1, 2, 3, 4].map((i) => avatar(690 + i * 105, 300 + (i % 2) * 40, 46, [C.sky, C.pink, C.sun, C.mint, C.sky][i])).join("") +
    `<path d="M880 190 l20 -40 l25 30 l25 -30 l20 40z" fill="${C.sun}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>` +
    tag(720, 460, "top 10", C.pink, -6),

  doc: (label) =>
    `<g transform="rotate(-4 860 330)">` + box(710, 110, 320, 420, C.white, { r: 16 }) +
    bar(750, 170, 180, C.ink, 16) + Array.from({ length: 7 }, (_, i) => bar(750, 220 + i * 34, i % 3 === 2 ? 170 : 240, C.grey, 10)).join("") + `</g>` +
    `<g transform="rotate(35 1060 300)"><rect x="1040" y="180" width="40" height="230" rx="8" fill="${C.sun}" stroke="${C.ink}" stroke-width="5"/><path d="M1040 410 L1060 450 L1080 410Z" fill="${C.pale}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/></g>` +
    (label ? tag(660, 480, label, C.mint, -6) : ""),

  list: (n) =>
    box(660, 120, 440, 420, C.white, { r: 24 }) +
    Array.from({ length: Math.min(n, 5) }, (_, i) =>
      circle(710, 180 + i * 72, 22, [C.sky, C.pink, C.sun, C.mint, C.sky][i], { sw: 4 }) + text(710, 189 + i * 72, String(i + 1), { size: 24, anchor: "middle" }) +
      bar(750, 172 + i * 72, 260, C.ink, 14) + bar(750, 196 + i * 72, 180, C.grey, 10)
    ).join("") + sparkle(1120, 110, 1, C.sun),

  builder: () =>
    box(640, 150, 230, 90, C.white, { r: 45 }) + text(670, 205, "make an app", { size: 26, weight: 700 }) +
    `<path d="M880 195 h40" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/><path d="M910 182 l14 13 l-14 13" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` +
    browser(860, 260, 280, 260) + bar(890, 340, 160, C.ink, 14) + box(890, 370, 220, 50, C.paper, { shadow: 0, r: 10, sw: 4 }) + box(890, 440, 120, 44, C.blue, { shadow: 0, r: 22, sw: 4 }) +
    sparkle(700, 330, 1.1, C.sun) + sparkle(780, 450, 0.7, C.pink),

  clip: () =>
    box(660, 150, 360, 220, C.white, { r: 22 }) + `<rect x="684" y="174" width="312" height="172" rx="12" fill="${C.pink}" stroke="${C.ink}" stroke-width="4"/>` +
    circle(840, 260, 28, C.white, { sw: 4 }) + `<path d="M832 246 L854 260 L832 274Z" fill="${C.ink}"/>` +
    // scissors
    circle(1030, 460, 30, C.white, { sw: 6 }) + circle(1100, 430, 30, C.white, { sw: 6 }) +
    `<path d="M1052 440 L960 330 M1078 452 L960 360" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>` +
    coin(720, 470, "₹", 32) + coin(800, 500, "₹", 26),
};

// ---- every post: [short headline lines, picture] -------------------------
const POSTS = {
  "coolify-vs-dokploy": [["Coolify vs", "Dokploy"], M.vs("Coolify", "Dokploy")],
  "best-ai-avatar-video-generators": [["10 AI avatar", "video tools"], M.video("tested 10")],
  "claude-code-lessons-workflow-skills-context": [["Claude Code", "lessons from", "1,000+ hours"], M.terminal("plan, build, verify", ["skills loaded", "context kept", "tests passed"])],
  "build-ai-mobile-app-stitch-antigravity-flutter": [["Build an AI", "mobile app"], M.phone()],
  "10-github-repos-kill-subscriptions": [["10 GitHub repos", "that replace", "subscriptions"], M.repos()],
  "n8n-ai-lead-generation-agent": [["Free AI lead", "agent with n8n"], M.leads()],
  "find-ready-to-buy-b2b-leads-close-with-ai": [["Find B2B leads", "ready to buy"], M.leads()],
  "hermes-agent-quicksilver-update-chief-of-staff": [["Hermes Agent as", "your chief", "of staff"], M.terminal("plan my week", ["inbox sorted", "meetings booked", "report sent"])],
  "automated-youtube-video-system-claude-n8n-heygen": [["A YouTube", "channel on", "autopilot"], M.video("auto-made")],
  "host-multiple-apps-one-vps-coolify": [["Many apps,", "one VPS"], M.server()],
  "kimi-k2-6-agent-swarm-review": [["Kimi K2.6:", "300 agents", "at once"], M.agents()],
  "claude-opus-free-30-days-gitlab": [["Claude Opus", "free for", "30 days"], M.terminal("claude --model opus", ["account linked", "30 days free"])],
  "whatsapp-business-ai-agent-setup-free": [["A free WhatsApp", "AI agent"], M.chat()],
  "ai-lead-generation-hermes-agent-google-antigravity": [["1000+ leads", "while you sleep"], M.leads()],
  "sell-ai-websites-local-businesses-india": [["Sell AI websites", "to local", "businesses"], M.money("₹")],
  "make-money-clipping-india": [["Make money", "clipping videos"], M.clip()],
  "pass-utm-parameters-gohighlevel-form": [["UTM tracking", "in GoHighLevel", "forms"], M.utm()],
  "how-to-use-google-gemini-omni": [["Make avatar", "videos with", "Gemini Omni"], M.video("UGC style")],
  "octo-browser-review-anti-detect-browser": [["Octo Browser", "review"], M.profiles()],
  "adspower-review-anti-detect-browser": [["AdsPower", "review"], M.profiles()],
  "multi-login-browser-setup": [["Run many", "app profiles", "in one browser"], M.profiles()],
  "connect-claude-ai-to-wordpress-novamira": [["Connect Claude", "to WordPress"], M.terminal("publish my draft", ["WordPress connected", "post published"])],
  "aisensy-vs-wati-whatsapp-marketing-tool": [["AiSensy vs", "Wati"], M.vs("AiSensy", "Wati")],
  "ai-tools-whatsapp-automation": [["5 AI tools for", "WhatsApp", "automation"], M.chat()],
  "ghl-ai-studio-lead-generation-system": [["Lead system with", "GHL AI Studio"], M.leads()],
  "free-open-source-whatsapp-crm-setup": [["Free open-source", "WhatsApp CRM"], M.chat()],
  "liven-app-review": [["Liven app:", "worth it?"], M.review("subscription trap?")],
  "gohighlevel-vs-systemeio": [["GoHighLevel vs", "Systeme.io"], M.vs("GoHighLevel", "Systeme")],
  "gohighlevel-vs-hubspot": [["GoHighLevel vs", "HubSpot"], M.vs("GoHighLevel", "HubSpot")],
  "gohighlevel-ai-voice-agent-website-chat-widget": [["Build and sell", "AI voice agents"], M.voice()],
  "8-ai-agents-replace-agency-staff-2026": [["8 AI agents", "for your agency"], M.agents()],
  "ai-businesses-you-can-start-this-week": [["6 AI businesses", "to start", "this week"], M.money("$")],
  "gohighlevel-review-tutorial-2026": [["GoHighLevel", "review and", "tutorial"], M.pipeline()],
  "best-voice-ai-agents-agencies-businesses": [["10 best voice", "AI agents"], M.voice()],
  "gohighlevel-reputation-management-automate-google-reviews": [["Automate your", "Google reviews"], M.googleReviews()],
  "retell-ai-voice-agents-in-gohighlevel": [["Retell AI voice", "agents in GHL"], M.voice()],
  "best-websites-to-make-money-from-home": [["Make money", "from home"], M.money("$")],
  "n8n-mcp-update": [["The new n8n", "MCP update"], M.terminal("build the workflow", ["nodes added", "workflow live"])],
  "best-digital-marketers-in-india": [["Top digital", "marketers", "in India"], M.people()],
  "best-anti-detect-browsers": [["10 best", "anti-detect", "browsers"], M.profiles()],
  "whop-clipping-review-legit-or-scam": [["Whop Clips:", "legit or risky?"], M.review("legit?")],
  "hostinger-horizons-review": [["Hostinger", "Horizons", "review"], M.builder()],
  "paperpal-ai-review": [["Paperpal AI", "review"], M.doc("for papers")],
  "jenni-ai-review-2025-is-for-academic-writing": [["Jenni AI", "review"], M.doc("academic")],
  "abacus-ai-chatllm-in-depth-review-the-10-ai-super-tool": [["ChatLLM:", "the $10", "AI tool"], M.review("$10/mo")],
  "honest-heygen-ai-review-is-it-worth-it": [["HeyGen:", "worth it?"], M.video("my review")],
  "invideo-ai-review-my-honest-thoughts-after-1-year-of-use": [["InVideo AI", "after a year"], M.video("1 year in")],
  "my-honest-syllaby-ai-review-is-it-worth-your-money": [["Syllaby AI:", "worth the", "money?"], M.video("honest take")],
  "i-found-7-must-try-ai-tools-and-theyre-free": [["7 free AI tools", "worth trying"], M.list(5)],
  "finelo-review-a-scam-read-this-before-you-pay": [["Finelo:", "read before", "you pay"], M.review("before you pay")],
  "is-livegood-another-mlm-scam-heres-what-i-found": [["LiveGood:", "another MLM?"], M.review("MLM?")],
  "my-honest-review-on-digital-boss-academy-dba-2": [["Digital Boss", "Academy review"], M.review("honest take")],
  "6-high-ticket-affiliate-programs-that-actually-work-in-2025": [["6 high-ticket", "affiliate", "programs"], M.money("$")],
  "i-tried-the-super-affiliate-funnel-a-candid-review": [["Super Affiliate", "Funnel review"], M.review("I tried it")],
  "i-bought-sara-finances-affiliate-course-so-you-dont-have-to": [["Sara Finance's", "course, tested"], M.review("so you don't")],
  "top-12-high-demand-skills-that-will-make-you-money-in-2025": [["12 skills", "that pay"], M.list(5)],
  "why-i-left-outlier-ai-for-a-more-reliable-side-hustle": [["Outlier AI:", "is it legit?"], M.review("legit?")],
  "why-is-clepher-the-best-manychat-alternative-for-instagram": [["Clepher vs", "ManyChat"], M.vs("Clepher", "ManyChat")],
  "i-tried-coursiv-io-for-one-week-heres-my-honest-review": [["Coursiv.io", "after a week"], M.review("1 week in")],
  "how-you-can-create-and-monetize-animations-using-ai-for-free": [["Make and sell", "AI animations"], M.video("free")],
};

function cover(category, lines, picture) {
  const [label, bg] = CATEGORY[category] || ["Guide", BG.sky];
  const size = lines.length > 2 ? 60 : 68;
  const lh = size * 1.12;
  const top = lines.length > 2 ? 230 : 260;
  const body =
    // category sticker
    box(70, 80, Math.round(label.length * 17 + 56), 52, C.white, { r: 26, shadow: 5, sw: 4 }) +
    text(98, 115, label.toUpperCase(), { size: 20, weight: 800, spacing: 1.5 }) +
    lines.map((l, i) => text(70, top + i * lh, l, { size, weight: 800, spacing: -1.5 })).join("") +
    text(70, 590, "Indish Marketer", { size: 24, weight: 700 }) +
    picture;
  return svg(W, H, bg, body);
}

if (!process.env.POSTS_FILE) throw new Error("Set POSTS_FILE to a file of slug|category lines (see README.md).");
const rows = fs.readFileSync(process.env.POSTS_FILE, "utf8").trim().split("\n").map((r) => r.split("|"));
const only = new Set(process.argv.slice(2));
let made = 0;
for (const [slug, category] of rows) {
  if (only.size && !only.has(slug)) continue;
  const spec = POSTS[slug];
  if (!spec) {
    console.log("NO SPEC", slug);
    continue;
  }
  await sharp(Buffer.from(cover(category, spec[0], spec[1]))).webp({ quality: 82, effort: 6 }).toFile(path.join(OUT, `${slug}.webp`));
  made++;
}
console.log("rendered", made, "to", OUT);
