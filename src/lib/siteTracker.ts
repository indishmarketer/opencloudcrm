// Browser side of the first-party analytics (see /api/a/e). Records page
// views, real reading time (only while the tab is visible), scroll depth,
// clicks on links/buttons, and form submits. Requests are serialized so the
// first response can set the visitor/session cookies before anything else
// is sent, and the page-exit beacon uses sendBeacon so it survives unload.
// A heartbeat saves reading time while the tab is open, so a lost exit beacon
// no longer zeroes the visit, and the first real interaction is reported so
// the server can tell a person from a browser that loads a page and idles.

const ENDPOINT = "/api/a/e";
export const ASK_SOURCE_EVENT = "im:ask-source";
const MAX_ACTIONS_PER_PAGE = 40;
const HEARTBEAT_MS = 15_000;
const MAX_HEARTBEATS = 120; // 30 minutes per page load

type TrackerEvent = Record<string, unknown> & { t: string };

let installed = false;
let chain: Promise<void> = Promise.resolve();
let current: { pv: string; path: string; visibleSince: number | null; engagedMs: number; maxScroll: number; actions: number } | null = null;
let lastPath: string | null = null;
let humanSent = false;
let askSource = false;

/** True once the server has said this visit's source is unknown (in case
 * the prompt mounts after the event fired). */
export function sourceUnknown(): boolean {
  return askSource;
}
let heartbeats = 0;

declare global {
  interface Window {
    __imInternal?: boolean;
  }
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
  );
}

/** The owner's own browser: still tracked (as a test visit, flagged by the
 * server), but GA4 and Meta are kept from loading for it. */
function markInternal() {
  window.__imInternal = true;
}

function send(events: TrackerEvent[]) {
  if (!events.length) return;
  chain = chain.then(() =>
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ e: events }),
      keepalive: true,
      credentials: "same-origin",
    })
      .then((r) => (r.status === 200 ? r.json() : null))
      .then((data: { i?: number; a?: number } | null) => {
        if (data?.i) markInternal();
        // A new visitor with no known source: FoundViaPrompt may ask them.
        if (data?.a) {
          askSource = true;
          window.dispatchEvent(new Event(ASK_SOURCE_EVENT));
        }
      })
      .catch(() => {}),
  );
}

function beacon(events: TrackerEvent[]) {
  if (!events.length) return;
  const body = JSON.stringify({ e: events });
  if (navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "text/plain" }))) return;
  fetch(ENDPOINT, { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
}

function scrollPercent(): number {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  if (max <= 0) return 100;
  return Math.min(100, Math.round(((window.scrollY || doc.scrollTop) / max) * 100));
}

function engaged(): number {
  if (!current) return 0;
  return current.engagedMs + (current.visibleSince ? Date.now() - current.visibleSince : 0);
}

function endEvent(): TrackerEvent | null {
  if (!current) return null;
  return { t: "end", pv: current.pv, ms: engaged(), sc: current.maxScroll };
}

function action(k: string, tg: string | null, lb: string | null) {
  if (!current || current.actions >= MAX_ACTIONS_PER_PAGE) return;
  current.actions += 1;
  send([{ t: "ev", pv: current.pv, k, p: current.path, tg: tg?.slice(0, 500), lb: lb?.replace(/\s+/g, " ").trim().slice(0, 120) }]);
}

function onClick(ev: MouseEvent) {
  const el = (ev.target as Element | null)?.closest?.("a, button, [data-track]") as HTMLElement | null;
  if (!el) return;
  const label = el.getAttribute("data-track") || el.getAttribute("aria-label") || el.textContent || "";
  if (el.tagName === "A") {
    const href = (el as HTMLAnchorElement).href;
    if (!href) return;
    let kind = "click";
    try {
      const u = new URL(href, location.href);
      if (u.protocol === "mailto:" || u.protocol === "tel:") kind = "outbound";
      else if (u.host !== location.host) kind = "outbound";
      else if (/\.(pdf|zip|docx?|xlsx?|pptx?|csv|mp4)$/i.test(u.pathname)) kind = "download";
      action(el.hasAttribute("data-track") ? "cta" : kind, kind === "click" ? u.pathname : u.href, label);
    } catch {
      // malformed href
    }
    return;
  }
  action(el.hasAttribute("data-track") ? "cta" : "click", null, label);
}

function onSubmit(ev: Event) {
  const form = ev.target as HTMLFormElement | null;
  if (!form || form.tagName !== "FORM") return;
  action("form_submit", form.id || form.getAttribute("name") || form.getAttribute("action") || null, form.getAttribute("aria-label") || null);
}

function onScroll() {
  if (!current) return;
  const pct = scrollPercent();
  if (pct > current.maxScroll) current.maxScroll = pct;
}

function onVisibility() {
  if (!current) return;
  if (document.visibilityState === "hidden") {
    if (current.visibleSince) {
      current.engagedMs += Date.now() - current.visibleSince;
      current.visibleSince = null;
    }
    const end = endEvent();
    if (end) beacon([end]);
  } else if (!current.visibleSince) {
    current.visibleSince = Date.now();
  }
}

/** First real input: a tap, click, key or wheel. Scroll events are not
 * used because a script calling scrollTo() fires them too. */
function onInteract(ev: Event) {
  if (humanSent || !ev.isTrusted || !current) return;
  humanSent = true;
  send([{ t: "hi", pv: current.pv }]);
}

function heartbeat() {
  if (!current || document.visibilityState !== "visible" || heartbeats >= MAX_HEARTBEATS) return;
  heartbeats += 1;
  const end = endEvent();
  if (end) send([end]);
}

function install() {
  if (installed) return;
  installed = true;
  for (const type of ["pointerdown", "keydown", "touchstart", "wheel"]) {
    window.addEventListener(type, onInteract, { capture: true, passive: true });
  }
  window.setInterval(heartbeat, HEARTBEAT_MS);
  document.addEventListener("click", onClick, { capture: true, passive: true });
  document.addEventListener("submit", onSubmit, { capture: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", () => {
    const end = endEvent();
    if (end) beacon([end]);
  });
}

/** Records the visitor's answer to "How did you find this page?". */
export function sendFoundVia(key: string, text?: string) {
  send([{ t: "fv", v: key, x: text?.slice(0, 80) }]);
}

/** Visible reading time on the current page, in milliseconds. */
export function currentEngagedMs(): number {
  return engaged();
}

/** Call on every client-side route change (pathname). */
export function trackPageview(pathname: string) {
  if (typeof window === "undefined") return;
  // Automated browsers (Puppeteer, Playwright, Selenium) set this flag;
  // real visitors never do.
  if (navigator.webdriver) return;
  install();
  if (current && current.path === pathname) return;
  const end = endEvent();
  const pv = uuid();
  const first = lastPath === null;
  const events: TrackerEvent[] = [];
  if (end) events.push(end);
  events.push({
    t: "pv",
    pv,
    p: pathname,
    // Only the first page view of a load carries the query string (UTMs,
    // click ids) and the external referrer; later ones are in-app.
    q: first ? location.search.slice(0, 1000) : undefined,
    r: first ? document.referrer || undefined : undefined,
    pp: lastPath || undefined,
    ti: document.title,
    l: navigator.language,
  });
  current = { pv, path: pathname, visibleSince: document.visibilityState === "visible" ? Date.now() : null, engagedMs: 0, maxScroll: 0, actions: 0 };
  lastPath = pathname;
  send(events);
  // The title often updates just after navigation; scroll baseline too.
  setTimeout(onScroll, 1500);
}
