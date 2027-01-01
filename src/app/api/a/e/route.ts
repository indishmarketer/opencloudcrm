import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { SITE_HOSTNAME } from "@/lib/liveSiteUrl";
import { classifyChannel, cleanPath, detectApp, isBotUserAgent, parseFoundVia, parseUserAgent, safeQuery } from "@/lib/analyticsClassify";
import {
  EMAIL_CLICK_COOKIE, INTERNAL_COOKIE, SESSION_COOKIE, SESSION_IDLE_MS, VISITOR_COOKIE,
  clientIp, isExcludedIp, isUuid, linkVisitorToContact, verifyEmailClick,
} from "@/lib/analyticsTracking";

// First-party analytics collector. The path is deliberately short and
// generic ("/api/a/e") so common ad-block lists that match "analytics",
// "collect" or "track" don't drop it.

type PageviewEvent = { t: "pv"; pv: string; p: string; q?: string; r?: string; ti?: string; l?: string; pp?: string };
type EndEvent = { t: "end"; pv: string; ms?: number; sc?: number };
type ActionEvent = { t: "ev"; pv?: string; k: string; p?: string; tg?: string; lb?: string };
type HumanEvent = { t: "hi"; pv?: string };
// Answer to "How did you find this page?" (see FOUND_VIA_OPTIONS).
type FoundViaEvent = { t: "fv"; v?: string; x?: string };
type IncomingEvent = PageviewEvent | EndEvent | ActionEvent | HumanEvent | FoundViaEvent;

// Reading time that marks a visit as a real person even without any input.
const HUMAN_ENGAGED_MS = 10_000;

const ACTION_KINDS = new Set(["click", "outbound", "cta", "form_submit", "download", "scroll", "video", "copy"]);
const MAX_EVENTS = 25;

// Light in-process burst guard (no DB write per hit).
const hits = new Map<string, { n: number; at: number }>();
function burstOk(key: string): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.at > 60_000) {
    hits.set(key, { n: 1, at: now });
    if (hits.size > 5000) hits.clear();
    return true;
  }
  h.n += 1;
  return h.n <= 120;
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent");
  if (isBotUserAgent(ua)) return new NextResponse(null, { status: 204 });
  // The owner's own visits are kept, flagged as test visits, so tracking
  // can be checked; reports hide them by default. GA4 and Meta are still
  // kept off for them via the internal cookie (they can't be filtered later).
  let internal = !!(req.cookies.get("im_admin_session")?.value || req.cookies.get(INTERNAL_COOKIE)?.value);

  const ip = clientIp(req.headers);
  if (ip && !burstOk(ip)) return new NextResponse(null, { status: 204 });
  try {
    if (!internal && (await isExcludedIp(ip))) internal = true;
  } catch {
    // exclusions table missing during a rollout: keep collecting
  }

  let body: { e?: IncomingEvent[] };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const events = Array.isArray(body.e) ? body.e.slice(0, MAX_EVENTS) : [];
  if (!events.length) return new NextResponse(null, { status: 204 });

  let visitorId = req.cookies.get(VISITOR_COOKIE)?.value;
  let sessionId = req.cookies.get(SESSION_COOKIE)?.value;
  const firstPv = events.find((e): e is PageviewEvent => e.t === "pv" && isUuid(e.pv));
  const emailContact = verifyEmailClick(req.cookies.get(EMAIL_CLICK_COOKIE)?.value);
  // Set when a new visitor lands with no known source: the page may then
  // ask them once how they found it.
  let askSource = false;

  try {
    // ── Visitor ────────────────────────────────────────────────────────
    let visitorKnown = false;
    let visitorContact: number | null = null;
    if (isUuid(visitorId)) {
      const v = await pool.query("SELECT contact_id FROM analytics_visitors WHERE id = $1", [visitorId]);
      visitorKnown = !!v.rowCount;
      visitorContact = v.rows[0]?.contact_id ? Number(v.rows[0].contact_id) : null;
    }
    if (!visitorKnown) {
      if (!firstPv) return new NextResponse(null, { status: 204 });
      visitorId = randomUUID();
    }

    // ── Session ────────────────────────────────────────────────────────
    let sessionValid = false;
    if (visitorKnown && isUuid(sessionId)) {
      const s = await pool.query(
        "SELECT 1 FROM analytics_sessions WHERE id = $1 AND visitor_id = $2 AND last_activity_at > now() - make_interval(secs => $3)",
        [sessionId, visitorId, SESSION_IDLE_MS / 1000],
      );
      sessionValid = !!s.rowCount;
    }

    const country = str(req.headers.get("cf-ipcountry"), 2);
    if (!sessionValid) {
      if (!firstPv) return new NextResponse(null, { status: 204 });
      sessionId = randomUUID();
      const params = new URLSearchParams(firstPv.q || "");
      const clickId = ["gclid", "msclkid", "fbclid", "ttclid", "li_fat_id"].find((k) => params.get(k)) || null;
      const app = detectApp(ua, req.headers.get("x-requested-with"));
      const ch = classifyChannel({
        referrer: firstPv.r, siteHost: SITE_HOSTNAME,
        utmSource: params.get("utm_source"), utmMedium: params.get("utm_medium"), clickId, app, params,
      });
      // An internal referrer on a fresh session means the old one timed out
      // mid-visit: treat as direct rather than a self-referral.
      let channel: string = ch.channel === "internal" ? "direct" : ch.channel;
      let source = ch.source;
      if (emailContact && channel === "direct") {
        channel = "email";
        source = "email";
      }
      const landing = cleanPath(firstPv.p);
      const parsed = parseUserAgent(ua);
      if (!visitorKnown) {
        await pool.query(
          `INSERT INTO analytics_visitors (id, first_channel, first_source, first_landing_path, country)
           VALUES ($1, $2, $3, $4, $5)`,
          [visitorId, channel, source, landing, country],
        );
      }
      await pool.query(
        `INSERT INTO analytics_sessions (id, visitor_id, contact_id, is_new_visitor, landing_path, exit_path, referrer, referrer_host,
           channel, source, medium, campaign, term, content, click_id, country, region, city, device, browser, os, language, is_internal,
           app, user_agent, landing_query)
         VALUES ($1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)`,
        [
          sessionId, visitorId, visitorContact, !visitorKnown, landing,
          ch.channel === "internal" ? null : str(firstPv.r, 500), ch.channel === "internal" ? null : ch.referrerHost,
          channel, source, str(params.get("utm_medium"), 100), str(params.get("utm_campaign"), 200),
          str(params.get("utm_term"), 200), str(params.get("utm_content"), 200), clickId,
          country, str(req.headers.get("cf-region"), 100), str(req.headers.get("cf-ipcity"), 100),
          parsed.device, parsed.browser, parsed.os, str(firstPv.l, 20), internal,
          app, str(ua, 400), safeQuery(firstPv.q),
        ],
      );
      askSource = channel === "direct" && !visitorKnown && !internal;
      await pool.query(
        "UPDATE analytics_visitors SET sessions_count = sessions_count + 1, last_seen_at = now(), country = COALESCE($2, country) WHERE id = $1",
        [visitorId, country],
      );
    }

    // ── Events ─────────────────────────────────────────────────────────
    for (const e of events) {
      if (e.t === "pv" && isUuid(e.pv)) {
        const path = cleanPath(e.p);
        await pool.query(
          `WITH s AS (
             UPDATE analytics_sessions SET pageviews = pageviews + 1, exit_path = $4, last_activity_at = now(),
               human_at = CASE WHEN pageviews >= 1 THEN COALESCE(human_at, now()) ELSE human_at END
             WHERE id = $2 RETURNING pageviews
           )
           INSERT INTO analytics_pageviews (id, session_id, visitor_id, path, title, previous_path, seq)
           SELECT $1, $2, $3, $4, $5, $6, s.pageviews FROM s
           ON CONFLICT (id) DO NOTHING`,
          [e.pv, sessionId, visitorId, path, str(e.ti, 300), e.pp ? cleanPath(e.pp) : null],
        );
      } else if (e.t === "end" && isUuid(e.pv)) {
        const ms = Math.max(0, Math.min(Number(e.ms) || 0, 4 * 3600_000));
        const sc = Math.max(0, Math.min(Math.round(Number(e.sc) || 0), 100));
        await pool.query(
          `WITH old AS (SELECT engaged_ms FROM analytics_pageviews WHERE id = $1 AND session_id = $2),
           pv AS (
             UPDATE analytics_pageviews SET engaged_ms = GREATEST(engaged_ms, $3), max_scroll = GREATEST(max_scroll, $4)
             WHERE id = $1 AND session_id = $2 RETURNING engaged_ms
           )
           UPDATE analytics_sessions SET
             engaged_ms = engaged_ms + GREATEST((SELECT engaged_ms FROM pv) - COALESCE((SELECT engaged_ms FROM old), 0), 0),
             max_scroll = GREATEST(max_scroll, $4), last_activity_at = now(),
             human_at = CASE WHEN $3::bigint >= $5::bigint THEN COALESCE(human_at, now()) ELSE human_at END
           WHERE id = $2 AND EXISTS (SELECT 1 FROM pv)`,
          [e.pv, sessionId, ms, sc, HUMAN_ENGAGED_MS],
        );
      } else if (e.t === "ev" && ACTION_KINDS.has(e.k)) {
        await pool.query(
          `WITH s AS (UPDATE analytics_sessions SET events = events + 1, last_activity_at = now(), human_at = COALESCE(human_at, now()) WHERE id = $1 RETURNING id)
           INSERT INTO analytics_events (session_id, visitor_id, pageview_id, type, path, target, label)
           SELECT $1, $2, $3, $4, $5, $6, $7 FROM s`,
          [sessionId, visitorId, isUuid(e.pv) ? e.pv : null, e.k, e.p ? cleanPath(e.p) : null, str(e.tg, 500), str(e.lb, 120)],
        );
      } else if (e.t === "fv") {
        const answer = parseFoundVia(e.v, e.x);
        if (answer) {
          await pool.query("UPDATE analytics_sessions SET found_via = $2, human_at = COALESCE(human_at, now()) WHERE id = $1", [sessionId, answer]);
          await pool.query("UPDATE analytics_visitors SET found_via = COALESCE(found_via, $2) WHERE id = $1", [visitorId, answer]);
        }
      } else if (e.t === "hi") {
        await pool.query(
          "UPDATE analytics_sessions SET human_at = COALESCE(human_at, now()), last_activity_at = now() WHERE id = $1",
          [sessionId],
        );
      }
    }

    if (internal && sessionValid) {
      await pool.query("UPDATE analytics_sessions SET is_internal = true WHERE id = $1 AND NOT is_internal", [sessionId]);
    }
    if (!internal && !visitorContact && emailContact && isUuid(visitorId) && isUuid(sessionId)) {
      await linkVisitorToContact(visitorId, sessionId, emailContact);
      visitorContact = emailContact;
    }
    // A signed-in member is a known contact even without a form.
    if (!internal && !visitorContact && req.cookies.get("im_session")?.value && isUuid(visitorId) && isUuid(sessionId)) {
      const session = await getSession();
      if (session) {
        const c = await pool.query("SELECT id FROM contacts WHERE user_id = $1", [session.userId]);
        if (c.rows[0]) await linkVisitorToContact(visitorId, sessionId, Number(c.rows[0].id));
      }
    }
  } catch (error) {
    console.error("analytics collect failed (non-fatal):", error);
    return new NextResponse(null, { status: 204 });
  }

  const res = NextResponse.json(internal ? { ok: 1, i: 1 } : askSource ? { ok: 1, a: 1 } : { ok: 1 });
  if (internal) res.cookies.set(INTERNAL_COOKIE, "1", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: true });
  if (emailContact) res.cookies.delete(EMAIL_CLICK_COOKIE);
  res.cookies.set(VISITOR_COOKIE, visitorId!, { path: "/", maxAge: 60 * 60 * 24 * 400, sameSite: "lax", secure: true, httpOnly: true });
  res.cookies.set(SESSION_COOKIE, sessionId!, { path: "/", maxAge: SESSION_IDLE_MS / 1000, sameSite: "lax", secure: true, httpOnly: true });
  return res;
}
