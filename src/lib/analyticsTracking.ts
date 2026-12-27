import crypto from "node:crypto";
import ipaddr from "ipaddr.js";
import { pool } from "@/lib/db";
import { getSessionSecret } from "@/lib/sessionSecret";

/** Short-lived cookie set by the email click redirect, carrying a signed
 * contact id so the landing visit is credited to email and linked. */
export const EMAIL_CLICK_COOKIE = "im_ec";

function emailClickMac(id: number): string {
  return crypto.createHmac("sha256", `analytics-ec:${getSessionSecret()}`).update(String(id)).digest("base64url").slice(0, 22);
}

export function signEmailClick(contactId: number): string {
  return `${contactId}.${emailClickMac(contactId)}`;
}

export function verifyEmailClick(value: string | undefined): number | null {
  if (!value) return null;
  const [idRaw, mac] = value.split(".");
  const id = Number(idRaw);
  if (!Number.isSafeInteger(id) || id <= 0 || !mac) return null;
  const expected = emailClickMac(id);
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  return id;
}

export const VISITOR_COOKIE = "im_vid";
export const SESSION_COOKIE = "im_sid";
/** Readable by the browser: when set, GA4 and Meta are never loaded, so
 * the owner's own browsing stays out of third-party numbers as well. */
export const INTERNAL_COOKIE = "im_internal";
export const SESSION_IDLE_MS = 30 * 60 * 1000;
const ADMIN_COOKIE = "im_admin_session";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

type HeaderSource = { get(name: string): string | null };

export function clientIp(headers: HeaderSource): string | null {
  const raw = headers.get("cf-connecting-ip") || headers.get("x-forwarded-for")?.split(",")[0] || headers.get("x-real-ip");
  return raw?.trim() || null;
}

let exclusionCache: { ranges: [ipaddr.IPv4 | ipaddr.IPv6, number][]; at: number } | null = null;

export function invalidateExclusionCache() {
  exclusionCache = null;
}

async function exclusionRanges() {
  if (exclusionCache && Date.now() - exclusionCache.at < 60_000) return exclusionCache.ranges;
  const { rows } = await pool.query<{ cidr: string }>("SELECT cidr FROM analytics_exclusions");
  const ranges: [ipaddr.IPv4 | ipaddr.IPv6, number][] = [];
  for (const r of rows) {
    const parsed = parseCidr(r.cidr);
    if (parsed) ranges.push(parsed);
  }
  exclusionCache = { ranges, at: Date.now() };
  return ranges;
}

/** Accepts a bare IP ("203.0.113.7") or a CIDR ("203.0.113.0/24"). */
export function parseCidr(value: string): [ipaddr.IPv4 | ipaddr.IPv6, number] | null {
  const v = value.trim();
  try {
    if (v.includes("/")) return ipaddr.parseCIDR(v);
    const addr = ipaddr.parse(v);
    return [addr, addr.kind() === "ipv4" ? 32 : 128];
  } catch {
    return null;
  }
}

function normalizeAddr(ip: string) {
  const addr = ipaddr.parse(ip);
  if (addr.kind() === "ipv6" && (addr as ipaddr.IPv6).isIPv4MappedAddress()) return (addr as ipaddr.IPv6).toIPv4Address();
  return addr;
}

export async function isExcludedIp(ip: string | null): Promise<boolean> {
  if (!ip || !ipaddr.isValid(ip)) return false;
  const addr = normalizeAddr(ip);
  for (const [range, bits] of await exclusionRanges()) {
    if (range.kind() !== addr.kind()) continue;
    if (addr.match([range, bits] as never)) return true;
  }
  return false;
}

/** Ties the browser that made the current request to a CRM contact, and
 * back-fills every earlier anonymous session from that browser, so a
 * contact's record shows what they read before they ever filled a form.
 * Called from ensureContact; outside a request (jobs, webhooks without our
 * cookies) or from the owner's own browser it is a silent no-op. */
export async function linkCurrentVisitorToContact(contactId: number): Promise<void> {
  if (!contactId) return;
  let visitorId: string | undefined;
  let sessionId: string | undefined;
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    if (store.get(ADMIN_COOKIE)?.value || store.get(INTERNAL_COOKIE)?.value) return;
    visitorId = store.get(VISITOR_COOKIE)?.value;
    sessionId = store.get(SESSION_COOKIE)?.value;
  } catch {
    return; // not inside a request
  }
  if (!isUuid(visitorId)) return;
  await linkVisitorToContact(visitorId, isUuid(sessionId) ? sessionId : null, contactId);
}

export async function linkVisitorToContact(visitorId: string, sessionId: string | null, contactId: number): Promise<void> {
  try {
    const visitor = await pool.query(
      `UPDATE analytics_visitors SET contact_id = $2, identified_at = COALESCE(identified_at, now())
       WHERE id = $1 RETURNING id`,
      [visitorId, contactId],
    );
    if (!visitor.rowCount) return;
    await pool.query(
      "UPDATE analytics_sessions SET contact_id = $2 WHERE visitor_id = $1 AND contact_id IS NULL",
      [visitorId, contactId],
    );
    if (!sessionId) return;
    // "new" when the contact row was created moments ago, i.e. this visit
    // produced the lead; otherwise a known contact came back and signed in
    // or submitted again.
    const updated = await pool.query(
      `UPDATE analytics_sessions s SET contact_id = $3, human_at = COALESCE(s.human_at, now()),
         lead_type = COALESCE(s.lead_type,
           CASE WHEN c.created_at > now() - interval '3 minutes' THEN 'new' ELSE 'returning' END)
       FROM contacts c
       WHERE s.id = $1 AND s.visitor_id = $2 AND c.id = $3
       RETURNING s.lead_type, s.exit_path`,
      [sessionId, visitorId, contactId],
    );
    const row = updated.rows[0];
    if (row) {
      await pool.query(
        `INSERT INTO analytics_events (session_id, visitor_id, type, path, label)
         SELECT $1, $2, 'identify', $3, $4
         WHERE NOT EXISTS (SELECT 1 FROM analytics_events WHERE session_id = $1 AND type = 'identify')`,
        [sessionId, visitorId, row.exit_path, row.lead_type],
      );
    }
  } catch (error) {
    console.error("analytics visitor link failed (non-fatal):", error);
  }
}
