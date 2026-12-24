// Browser side of the first-party analytics (see /api/a/e). Records page
// views, real reading time (only while the tab is visible), scroll depth,
// clicks on links/buttons, and form submits. Requests are serialized so the
// first response can set the visitor/session cookies before anything else
// is sent, and the page-exit beacon uses sendBeacon so it survives unload.

const ENDPOINT = "/api/a/e";
const MAX_ACTIONS_PER_PAGE = 40;

type TrackerEvent = Record<string, unknown> & { t: string };

let installed = false;
let internal = false;
let clarityId: string | null = null;
let clarityLoaded = false;
let chain: Promise<void> = Promise.resolve();
let current: { pv: string; path: string; visibleSince: number | null; engagedMs: number; maxScroll: number; actions: number } | null = null;
let lastPath: string | null = null;

declare global {
  interface Window {
    __imInternal?: boolean;
    clarity?: (...args: unknown[]) => void;
  }
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
  );
}

function hasInternalCookie(): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith("im_internal="));
}

function markInternal() {
  internal = true;
  window.__imInternal = true;
}

function loadClarity() {
  if (clarityLoaded || internal || !clarityId) return;
  clarityLoaded = true;
  const w = window as unknown as { clarity?: { q?: unknown[] } & ((...a: unknown[]) => void) };
  w.clarity = w.clarity || Object.assign((...a: unknown[]) => { (w.clarity!.q = w.clarity!.q || []).push(a); }, {});
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`;
  document.head.appendChild(s);
}

function send(events: TrackerEvent[]) {
  if (internal || !events.length) return;
  chain = chain.then(() =>
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ e: events }),
      keepalive: true,
      credentials: "same-origin",
    })
      .then((r) => (r.status === 200 ? r.json() : null))
      .then((data: { i?: number; c?: string } | null) => {
        if (data?.i) markInternal();
        if (data?.c && !clarityId) {
          clarityId = data.c;
          loadClarity();
        }
      })
      .catch(() => {}),
  );
}

function beacon(events: TrackerEvent[]) {
  if (internal || !events.length) return;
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

function install() {
  if (installed) return;
  installed = true;
  if (hasInternalCookie()) markInternal();
  document.addEventListener("click", onClick, { capture: true, passive: true });
  document.addEventListener("submit", onSubmit, { capture: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", () => {
    const end = endEvent();
    if (end) beacon([end]);
  });
}

/** Call on every client-side route change (pathname). */
export function trackPageview(pathname: string) {
  if (typeof window === "undefined") return;
  install();
  if (internal) return;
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
