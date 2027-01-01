import { pool } from "@/lib/db";
import { CHANNEL_LABELS, FOUND_VIA_LABELS, rangeBounds, type Channel, type FoundVia, type RangeKey } from "@/lib/analyticsClassify";
import { CONTACT_SOURCE_LABELS } from "@/lib/contacts";

/** Groups every URL (including pages added later) into a site section by
 * its path prefix, so the report stays readable as the site grows. */
const SECTION_SQL = (col: string) => `CASE
  WHEN ${col} = '/' THEN 'Home'
  WHEN ${col} LIKE '/blog%' OR ${col} LIKE '/author%' THEN 'Blog'
  WHEN ${col} LIKE '/courses%' OR ${col} LIKE '/account/courses%' THEN 'Courses'
  WHEN ${col} LIKE '/guides%' THEN 'Free guides'
  WHEN ${col} LIKE '/newsletter%' OR ${col} LIKE '/new-newsletter%' THEN 'Newsletter'
  WHEN ${col} LIKE '/contact%' OR ${col} LIKE '/book%' THEN 'Contact & booking'
  WHEN ${col} LIKE '/f/%' THEN 'Forms'
  WHEN ${col} ~ '^/(signup|login|verify|verify-email|forgot-password|reset-password|oauth)' THEN 'Sign up & login'
  WHEN ${col} LIKE '/account%' THEN 'Member area'
  WHEN ${col} LIKE '/reviews%' THEN 'Reviews'
  WHEN ${col} ~ '^/(privacy-policy|terms|refund-policy)' THEN 'Legal'
  ELSE 'Other pages' END`;

// Reports over the first-party analytics tables. Everything here is a plain
// database read, so the dashboard can recompute on every view at no API cost.

// A session counts as engaged (not a bounce) when the visitor stayed 10+
// seconds of visible time, opened a second page, or became a contact.
const ENGAGED = "(s.engaged_ms >= 10000 OR s.pageviews >= 2 OR s.lead_type IS NOT NULL)";

const num = (v: unknown) => Number(v || 0);

/** Owner's own visits are stored as test visits (is_internal) and hidden
 * unless the dashboard's "Include my test visits" switch is on. A visit with
 * no sign of a real person (human_at NULL, see migration 257) is treated as
 * a bot and never counted. */
type Vis = string;
const visibility = (includeInternal: boolean): Vis =>
  includeInternal ? "(s.is_internal OR s.human_at IS NOT NULL)" : "(NOT s.is_internal AND s.human_at IS NOT NULL)";

async function kpis(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT count(*) AS sessions,
            count(DISTINCT s.visitor_id) AS visitors,
            count(*) FILTER (WHERE s.is_new_visitor) AS new_visitors,
            count(*) FILTER (WHERE ${ENGAGED}) AS engaged,
            COALESCE(sum(s.pageviews), 0) AS pageviews,
            COALESCE(avg(s.engaged_ms), 0) AS avg_engaged_ms,
            count(*) FILTER (WHERE s.lead_type = 'new') AS leads,
            count(DISTINCT s.contact_id) AS known_contacts
     FROM analytics_sessions s WHERE s.started_at >= $1 AND s.started_at < $2 AND ${vis}`,
    [start, end],
  );
  const r = rows[0];
  const sessions = num(r.sessions);
  return {
    sessions,
    visitors: num(r.visitors),
    newVisitors: num(r.new_visitors),
    engagedSessions: num(r.engaged),
    bounceRate: sessions ? 1 - num(r.engaged) / sessions : 0,
    pageviews: num(r.pageviews),
    avgEngagedSeconds: Math.round(num(r.avg_engaged_ms) / 1000),
    leads: num(r.leads),
    knownContacts: num(r.known_contacts),
    conversionRate: sessions ? num(r.leads) / sessions : 0,
  };
}

async function outcomes(start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*) FROM contacts WHERE created_at >= $1 AND created_at < $2) AS new_contacts,
       (SELECT count(*) FROM course_enrollments WHERE created_at >= $1 AND created_at < $2) AS enrollments,
       (SELECT count(*) FROM payment_orders WHERE status = 'paid' AND paid_at >= $1 AND paid_at < $2) AS purchases,
       (SELECT COALESCE(sum(amount_minor) FILTER (WHERE currency = 'INR'), 0) FROM payment_orders WHERE status = 'paid' AND paid_at >= $1 AND paid_at < $2) AS revenue_inr_minor,
       (SELECT COALESCE(sum(amount_minor) FILTER (WHERE currency = 'USD'), 0) FROM payment_orders WHERE status = 'paid' AND paid_at >= $1 AND paid_at < $2) AS revenue_usd_minor`,
    [start, end],
  );
  const r = rows[0];
  return {
    newContacts: num(r.new_contacts),
    enrollments: num(r.enrollments),
    purchases: num(r.purchases),
    revenueInr: num(r.revenue_inr_minor) / 100,
    revenueUsd: num(r.revenue_usd_minor) / 100,
  };
}

async function grouped(vis: Vis, dimension: string, start: Date, end: Date, limit = 20, where = "TRUE") {
  const { rows } = await pool.query(
    `SELECT ${dimension} AS key,
            count(*) AS sessions,
            count(DISTINCT s.visitor_id) AS visitors,
            count(*) FILTER (WHERE ${ENGAGED}) AS engaged,
            COALESCE(avg(s.engaged_ms), 0) AS avg_ms,
            count(*) FILTER (WHERE s.lead_type = 'new') AS leads
     FROM analytics_sessions s
     WHERE s.started_at >= $1 AND s.started_at < $2 AND ${where} AND ${vis}
     GROUP BY 1 ORDER BY sessions DESC LIMIT ${limit}`,
    [start, end],
  );
  return rows.map((r) => {
    const sessions = num(r.sessions);
    return {
      key: (r.key as string | null) ?? "(none)",
      sessions,
      visitors: num(r.visitors),
      engagedRate: sessions ? num(r.engaged) / sessions : 0,
      avgSeconds: Math.round(num(r.avg_ms) / 1000),
      leads: num(r.leads),
      conversionRate: sessions ? num(r.leads) / sessions : 0,
    };
  });
}

async function pages(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `WITH pv AS (
       SELECT p.path, count(*) AS views, count(DISTINCT p.visitor_id) AS visitors,
              avg(p.engaged_ms) FILTER (WHERE p.engaged_ms > 0) AS avg_ms,
              avg(p.max_scroll) FILTER (WHERE p.engaged_ms > 0) AS avg_scroll,
              count(*) FILTER (WHERE p.max_scroll >= 75) AS read_75
       FROM analytics_pageviews p JOIN analytics_sessions s ON s.id = p.session_id
       WHERE p.started_at >= $1 AND p.started_at < $2 AND ${vis}
       GROUP BY p.path
     ), ex AS (
       SELECT s.exit_path AS path, count(*) AS exits FROM analytics_sessions s
       WHERE s.started_at >= $1 AND s.started_at < $2 AND ${vis} GROUP BY 1
     ), ld AS (
       SELECT e.path, count(*) AS leads FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id
       WHERE ${vis} AND e.type = 'identify' AND e.label = 'new' AND e.occurred_at >= $1 AND e.occurred_at < $2 GROUP BY 1
     )
     SELECT pv.*, COALESCE(ex.exits, 0) AS exits, COALESCE(ld.leads, 0) AS leads
     FROM pv LEFT JOIN ex USING (path) LEFT JOIN ld USING (path)
     ORDER BY views DESC LIMIT 40`,
    [start, end],
  );
  return rows.map((r) => ({
    path: r.path as string,
    views: num(r.views),
    visitors: num(r.visitors),
    avgReadSeconds: Math.round(num(r.avg_ms) / 1000),
    avgScroll: Math.round(num(r.avg_scroll)),
    readThroughRate: num(r.views) ? num(r.read_75) / num(r.views) : 0,
    exits: num(r.exits),
    exitRate: num(r.views) ? Math.min(1, num(r.exits) / num(r.views)) : 0,
    leads: num(r.leads),
  }));
}

async function clicks(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT e.type, e.target, e.label, count(*) AS clicks, count(DISTINCT e.session_id) AS sessions,
            mode() WITHIN GROUP (ORDER BY e.path) AS on_path
     FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id
     WHERE ${vis} AND e.occurred_at >= $1 AND e.occurred_at < $2 AND e.type IN ('click', 'cta', 'outbound', 'download', 'form_submit')
     GROUP BY 1, 2, 3 ORDER BY clicks DESC LIMIT 40`,
    [start, end],
  );
  return rows.map((r) => ({
    type: r.type as string, target: r.target as string | null, label: r.label as string | null,
    clicks: num(r.clicks), sessions: num(r.sessions), onPath: r.on_path as string | null,
  }));
}

async function daily(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT to_char(s.started_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
            count(*) AS sessions, count(DISTINCT s.visitor_id) AS visitors,
            count(*) FILTER (WHERE s.lead_type = 'new') AS leads,
            COALESCE(sum(s.pageviews), 0) AS pageviews
     FROM analytics_sessions s WHERE s.started_at >= $1 AND s.started_at < $2 AND ${vis}
     GROUP BY 1 ORDER BY 1`,
    [start, end],
  );
  return rows.map((r) => ({ day: r.day as string, sessions: num(r.sessions), visitors: num(r.visitors), leads: num(r.leads), pageviews: num(r.pageviews) }));
}

async function sections(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT ${SECTION_SQL("p.path")} AS section, count(*) AS views, count(DISTINCT p.visitor_id) AS visitors,
            avg(p.engaged_ms) FILTER (WHERE p.engaged_ms > 0) AS avg_ms,
            count(DISTINCT p.path) AS pages
     FROM analytics_pageviews p JOIN analytics_sessions s ON s.id = p.session_id
     WHERE p.started_at >= $1 AND p.started_at < $2 AND ${vis}
     GROUP BY 1 ORDER BY views DESC`,
    [start, end],
  );
  const leads = await pool.query(
    `SELECT ${SECTION_SQL("e.path")} AS section, count(*) AS leads
     FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id
     WHERE ${vis} AND e.type = 'identify' AND e.label = 'new' AND e.occurred_at >= $1 AND e.occurred_at < $2
     GROUP BY 1`,
    [start, end],
  );
  const leadMap = new Map(leads.rows.map((r) => [r.section as string, num(r.leads)]));
  return rows.map((r) => ({
    section: r.section as string, views: num(r.views), visitors: num(r.visitors), pages: num(r.pages),
    avgReadSeconds: Math.round(num(r.avg_ms) / 1000), leads: leadMap.get(r.section as string) || 0,
  }));
}

/** How new contacts came in during the range, from the CRM itself (covers
 * forms, newsletter, guides, account signups, courses, meetings...). */
async function signupSources(start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT COALESCE(source, 'synced') AS source, count(*) AS contacts,
            mode() WITHIN GROUP (ORDER BY source_detail) AS top_detail
     FROM contacts WHERE created_at >= $1 AND created_at < $2
     GROUP BY 1 ORDER BY contacts DESC`,
    [start, end],
  );
  return rows.map((r) => ({
    source: r.source as string,
    label: (CONTACT_SOURCE_LABELS as Record<string, string>)[r.source as string] || (r.source === "synced" ? "Imported / synced" : String(r.source)),
    contacts: num(r.contacts),
    topDetail: r.top_detail as string | null,
  }));
}

async function hourly(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT extract(hour FROM s.started_at AT TIME ZONE 'Asia/Kolkata')::int AS hour, count(*) AS sessions
     FROM analytics_sessions s WHERE s.started_at >= $1 AND s.started_at < $2 AND ${vis} GROUP BY 1 ORDER BY 1`,
    [start, end],
  );
  const out = Array.from({ length: 24 }, (_, hour) => ({ hour, sessions: 0 }));
  for (const r of rows) out[num(r.hour)].sessions = num(r.sessions);
  return out;
}

/** Contacts first seen in the range, followed down the funnel: did their
 * emails arrive, get opened and clicked, did they enrol, did they pay. */
async function contactFunnel(start: Date, end: Date) {
  const { rows } = await pool.query(
    `WITH c AS (SELECT id, user_id FROM contacts WHERE created_at >= $1 AND created_at < $2)
     SELECT count(*) AS contacts,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM email_deliveries d WHERE d.contact_id = c.id AND d.status IN ('sent','delivered') AND NOT d.is_test)) AS emailed,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM email_deliveries d WHERE d.contact_id = c.id AND d.first_opened_at IS NOT NULL AND NOT d.is_test)) AS opened,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM email_deliveries d WHERE d.contact_id = c.id AND d.first_clicked_at IS NOT NULL AND NOT d.is_test)) AS clicked,
       count(*) FILTER (WHERE c.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM course_enrollments ce WHERE ce.user_id = c.user_id)) AS enrolled,
       count(*) FILTER (WHERE c.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM lesson_progress lp WHERE lp.user_id = c.user_id)) AS started_lessons,
       count(*) FILTER (WHERE c.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM payment_orders po WHERE po.user_id = c.user_id AND po.status = 'paid')) AS paid
     FROM c`,
    [start, end],
  );
  const r = rows[0];
  return [
    { step: "New contacts", count: num(r.contacts) },
    { step: "Received an email", count: num(r.emailed) },
    { step: "Opened an email", count: num(r.opened) },
    { step: "Clicked an email", count: num(r.clicked) },
    { step: "Enrolled in a course", count: num(r.enrolled) },
    { step: "Completed a lesson", count: num(r.started_lessons) },
    { step: "Paid", count: num(r.paid) },
  ];
}

async function siteFunnel(vis: Vis, start: Date, end: Date) {
  const { rows } = await pool.query(
    `SELECT count(*) AS sessions,
            count(*) FILTER (WHERE ${ENGAGED}) AS engaged,
            count(*) FILTER (WHERE s.pageviews >= 3) AS explored,
            count(*) FILTER (WHERE EXISTS (SELECT 1 FROM analytics_events e WHERE e.session_id = s.id AND e.type IN ('cta','form_submit'))) AS acted,
            count(*) FILTER (WHERE s.lead_type = 'new') AS leads
     FROM analytics_sessions s WHERE s.started_at >= $1 AND s.started_at < $2 AND ${vis}`,
    [start, end],
  );
  const r = rows[0];
  return [
    { step: "Visits", count: num(r.sessions) },
    { step: "Engaged (10s+ or 2+ pages)", count: num(r.engaged) },
    { step: "Explored 3+ pages", count: num(r.explored) },
    { step: "Clicked a CTA or submitted a form", count: num(r.acted) },
    { step: "Became a contact", count: num(r.leads) },
  ];
}

export async function recentSessions(limit = 50, filter: { contactId?: number } = {}) {
  const params: unknown[] = [limit];
  // A contact's own journey shows every visit; the visitor list hides bots.
  let where = "(s.human_at IS NOT NULL OR s.is_internal)";
  if (filter.contactId) {
    params.push(filter.contactId);
    where = "s.contact_id = $2";
  }
  const { rows } = await pool.query(
    `SELECT s.id, s.started_at, s.last_activity_at, s.channel, s.source, s.campaign, s.referrer_host, s.landing_path, s.exit_path,
            s.country, s.city, s.device, s.browser, s.os, s.pageviews, s.engaged_ms, s.max_scroll, s.lead_type, s.is_new_visitor, s.is_internal,
            s.app, s.found_via, s.landing_query, s.contact_id, c.email AS contact_email, COALESCE(c.name, NULLIF(trim(concat(c.first_name, ' ', c.last_name)), '')) AS contact_name
     FROM analytics_sessions s LEFT JOIN contacts c ON c.id = s.contact_id
     WHERE ${where}
     ORDER BY s.started_at DESC LIMIT $1`,
    params,
  );
  return rows.map((r) => ({
    id: r.id as string,
    startedAt: new Date(r.started_at).toISOString(),
    lastActivityAt: new Date(r.last_activity_at).toISOString(),
    channel: r.channel as string,
    channelLabel: CHANNEL_LABELS[r.channel as Channel] || r.channel,
    source: r.source as string | null,
    campaign: r.campaign as string | null,
    referrerHost: r.referrer_host as string | null,
    landingPath: r.landing_path as string | null,
    exitPath: r.exit_path as string | null,
    country: r.country as string | null,
    city: r.city as string | null,
    device: r.device as string | null,
    browser: r.browser as string | null,
    os: r.os as string | null,
    pageviews: num(r.pageviews),
    engagedSeconds: Math.round(num(r.engaged_ms) / 1000),
    maxScroll: num(r.max_scroll),
    leadType: r.lead_type as string | null,
    isNewVisitor: !!r.is_new_visitor,
    isTest: !!r.is_internal,
    app: r.app as string | null,
    foundVia: r.found_via
      ? (FOUND_VIA_LABELS[String(r.found_via).split(":")[0] as FoundVia] || r.found_via) + (String(r.found_via).startsWith("other:") ? `: ${String(r.found_via).slice(6)}` : "")
      : null,
    landingQuery: r.landing_query as string | null,
    contactId: r.contact_id ? Number(r.contact_id) : null,
    contactEmail: r.contact_email as string | null,
    contactName: r.contact_name as string | null,
  }));
}

export async function sessionDetail(sessionId: string) {
  const [pvs, evs] = await Promise.all([
    pool.query(
      "SELECT id, path, title, started_at, engaged_ms, max_scroll, seq FROM analytics_pageviews WHERE session_id = $1 ORDER BY seq, started_at",
      [sessionId],
    ),
    pool.query(
      "SELECT occurred_at, type, path, target, label FROM analytics_events WHERE session_id = $1 ORDER BY occurred_at LIMIT 300",
      [sessionId],
    ),
  ]);
  return {
    pageviews: pvs.rows.map((r) => ({
      id: r.id as string, path: r.path as string, title: r.title as string | null,
      at: new Date(r.started_at).toISOString(), seconds: Math.round(num(r.engaged_ms) / 1000), scroll: num(r.max_scroll),
    })),
    events: evs.rows.map((r) => ({
      at: new Date(r.occurred_at).toISOString(), type: r.type as string, path: r.path as string | null,
      target: r.target as string | null, label: r.label as string | null,
    })),
  };
}

/** Everything known about one contact, in time order: website sessions
 * (before and after they signed up), email activity, course enrolments,
 * lessons, payments and CRM activities. */
export async function contactJourney(contactId: number) {
  const contact = await pool.query("SELECT id, user_id, normalized_email, created_at FROM contacts WHERE id = $1", [contactId]);
  const c = contact.rows[0];
  if (!c) return null;
  const userId = c.user_id ? Number(c.user_id) : null;
  const [sessions, emails, enrollments, lessons, payments, activities, firstTouch] = await Promise.all([
    recentSessions(100, { contactId }),
    pool.query(
      `SELECT subject, template_key, category, status, sent_at, first_opened_at, first_clicked_at, open_count, click_count
       FROM email_deliveries WHERE contact_id = $1 AND NOT is_test ORDER BY COALESCE(sent_at, created_at) DESC LIMIT 100`,
      [contactId],
    ),
    userId
      ? pool.query(
          "SELECT ce.created_at, ce.tier, ce.granted_via, co.title FROM course_enrollments ce JOIN courses co ON co.id = ce.course_id WHERE ce.user_id = $1",
          [userId],
        )
      : Promise.resolve({ rows: [] }),
    userId
      ? pool.query(
          `SELECT lp.completed_at, cl.title AS lesson, co.title AS course
           FROM lesson_progress lp JOIN course_lessons cl ON cl.id = lp.lesson_id
           JOIN course_modules cm ON cm.id = cl.module_id JOIN courses co ON co.id = cm.course_id
           WHERE lp.user_id = $1 ORDER BY lp.completed_at DESC LIMIT 100`,
          [userId],
        ).catch(() => ({ rows: [] }))
      : Promise.resolve({ rows: [] }),
    userId
      ? pool.query(
          "SELECT po.paid_at, po.amount_minor, po.currency, co.title FROM payment_orders po JOIN courses co ON co.id = po.course_id WHERE po.user_id = $1 AND po.status = 'paid'",
          [userId],
        )
      : Promise.resolve({ rows: [] }),
    pool.query(
      "SELECT activity_type, source, metadata, occurred_at FROM contact_activities WHERE contact_id = $1 ORDER BY occurred_at DESC LIMIT 100",
      [contactId],
    ),
    pool.query(
      `SELECT v.first_seen_at, v.first_channel, v.first_source, v.first_landing_path, v.sessions_count
       FROM analytics_visitors v WHERE v.contact_id = $1 ORDER BY v.first_seen_at LIMIT 1`,
      [contactId],
    ),
  ]);

  type Item = { at: string; kind: string; title: string; detail?: string | null; sessionId?: string };
  const items: Item[] = [];
  for (const s of sessions) {
    items.push({
      at: s.startedAt, kind: "visit", sessionId: s.id,
      title: `Visited from ${s.channelLabel}${s.source ? ` (${s.source})` : ""}${s.foundVia ? `, said: ${s.foundVia}` : ""}${s.leadType === "new" ? ", became a contact" : ""}`,
      detail: `${s.pageviews} page${s.pageviews === 1 ? "" : "s"}, ${s.engagedSeconds}s engaged, landed on ${s.landingPath}, left from ${s.exitPath}${s.country ? `, ${s.city ? `${s.city}, ` : ""}${s.country}` : ""}, ${s.device}`,
    });
  }
  for (const e of emails.rows) {
    if (e.sent_at) items.push({ at: new Date(e.sent_at).toISOString(), kind: "email", title: `Email sent: ${e.subject}`, detail: e.status });
    if (e.first_opened_at) items.push({ at: new Date(e.first_opened_at).toISOString(), kind: "email_open", title: `Opened: ${e.subject}`, detail: `${e.open_count} open(s)` });
    if (e.first_clicked_at) items.push({ at: new Date(e.first_clicked_at).toISOString(), kind: "email_click", title: `Clicked: ${e.subject}`, detail: `${e.click_count} click(s)` });
  }
  for (const e of enrollments.rows) items.push({ at: new Date(e.created_at).toISOString(), kind: "enroll", title: `Enrolled in ${e.title}`, detail: `${e.tier} via ${e.granted_via}` });
  for (const l of lessons.rows) items.push({ at: new Date(l.completed_at).toISOString(), kind: "lesson", title: `Completed lesson: ${l.lesson}`, detail: l.course });
  for (const p of payments.rows) if (p.paid_at) items.push({ at: new Date(p.paid_at).toISOString(), kind: "payment", title: `Paid for ${p.title}`, detail: `${(num(p.amount_minor) / 100).toFixed(2)} ${p.currency}` });
  for (const a of activities.rows) {
    if (a.activity_type === "email_sent" || a.activity_type === "email_opened" || a.activity_type === "email_clicked") continue;
    items.push({ at: new Date(a.occurred_at).toISOString(), kind: "activity", title: String(a.activity_type).replace(/_/g, " "), detail: a.source });
  }
  items.sort((a, z) => z.at.localeCompare(a.at));
  const ft = firstTouch.rows[0];
  return {
    firstTouch: ft
      ? {
          at: new Date(ft.first_seen_at).toISOString(),
          channel: CHANNEL_LABELS[ft.first_channel as Channel] || ft.first_channel,
          source: ft.first_source as string | null,
          landingPath: ft.first_landing_path as string | null,
        }
      : null,
    totals: {
      sessions: sessions.length,
      pageviews: sessions.reduce((s, x) => s + x.pageviews, 0),
      engagedSeconds: sessions.reduce((s, x) => s + x.engagedSeconds, 0),
    },
    items: items.slice(0, 300),
  };
}

type Insight = { level: "good" | "warn" | "info"; title: string; detail: string };

/** Plain rules over the numbers: where to look first. */
function buildInsights(report: BaseReport): Insight[] {
  const out: Insight[] = [];
  const { current, previous } = report.kpis;
  const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);
  const ch = pct(current.sessions, previous.sessions);
  if (ch !== null && Math.abs(ch) >= 20 && previous.sessions >= 10) {
    out.push({ level: ch > 0 ? "good" : "warn", title: `Visits ${ch > 0 ? "up" : "down"} ${Math.abs(ch)}% vs the previous period`, detail: `${current.sessions} sessions now vs ${previous.sessions} before.` });
  }
  const bestChannel = [...report.channels].filter((c) => c.sessions >= 5).sort((a, b) => b.conversionRate - a.conversionRate)[0];
  if (bestChannel && bestChannel.leads > 0) {
    out.push({ level: "good", title: `${bestChannel.label} converts best`, detail: `${(bestChannel.conversionRate * 100).toFixed(1)}% of its ${bestChannel.sessions} visits became contacts. More of this traffic is worth chasing.` });
  }
  for (const lp of report.landingPages.filter((p) => p.sessions >= 10 && p.engagedRate < 0.35).slice(0, 2)) {
    out.push({ level: "warn", title: `High bounce on ${lp.key}`, detail: `${Math.round((1 - lp.engagedRate) * 100)}% of ${lp.sessions} visits left within 10 seconds without opening another page. Check the headline, load speed and whether it matches what the visitor clicked.` });
  }
  for (const lp of report.landingPages.filter((p) => p.sessions >= 20 && p.leads === 0).slice(0, 2)) {
    out.push({ level: "info", title: `${lp.key} brings traffic but no contacts`, detail: `${lp.sessions} visits, 0 new contacts. A clear offer or form on this page could turn some of them into leads.` });
  }
  for (const p of report.pages.filter((x) => x.views >= 15 && x.avgScroll > 0 && x.avgScroll < 35).slice(0, 2)) {
    out.push({ level: "warn", title: `Readers stop early on ${p.path}`, detail: `Average scroll is ${p.avgScroll}% with ${p.avgReadSeconds}s read time. The opening may not hold attention.` });
  }
  const ai = report.channels.find((c) => c.key === "ai_assistant");
  if (ai && ai.sessions > 0) {
    out.push({ level: "info", title: `${ai.sessions} visit${ai.sessions === 1 ? "" : "s"} came from AI assistants`, detail: "ChatGPT, Perplexity, Gemini and similar tools are sending people here. GA4 lumps these into Referral." });
  }
  const funnel = report.contactFunnel;
  if (funnel[0].count >= 5 && funnel[1].count / funnel[0].count < 0.6) {
    out.push({ level: "warn", title: "Many new contacts never got an email", detail: `Only ${funnel[1].count} of ${funnel[0].count} new contacts received an email in their journey. Check the welcome automation.` });
  }
  if (!out.length) out.push({ level: "info", title: "Nothing unusual", detail: "No large swings or obvious problem pages in this period." });
  return out;
}

type BaseReport = Awaited<ReturnType<typeof buildBaseReport>>;

async function buildBaseReport(range: RangeKey, includeInternal: boolean) {
  const b = rangeBounds(range);
  const v = visibility(includeInternal);
  const [current, previous, out, outPrev, channels, sources, campaigns, countries, cities, landingPages, pageRows, clickRows, devices, browsers, dailyRows, hourlyRows, cFunnel, sFunnel, sectionRows, signupRows, trackingSince, apps, foundVia, foundViaOther, unknownPages] =
    await Promise.all([
      kpis(v, b.start, b.end), kpis(v, b.prevStart, b.prevEnd),
      outcomes(b.start, b.end), outcomes(b.prevStart, b.prevEnd),
      grouped(v, "s.channel", b.start, b.end, 12),
      grouped(v, "COALESCE(s.source, s.referrer_host, '(direct)')", b.start, b.end, 20),
      grouped(v, "s.campaign", b.start, b.end, 15, "s.campaign IS NOT NULL"),
      grouped(v, "s.country", b.start, b.end, 20),
      grouped(v, "concat_ws(', ', s.city, s.country)", b.start, b.end, 15, "s.city IS NOT NULL"),
      grouped(v, "s.landing_path", b.start, b.end, 25),
      pages(v, b.start, b.end),
      clicks(v, b.start, b.end),
      grouped(v, "s.device", b.start, b.end, 5),
      grouped(v, "s.browser", b.start, b.end, 8),
      daily(v, b.start, b.end),
      hourly(v, b.start, b.end),
      contactFunnel(b.start, b.end),
      siteFunnel(v, b.start, b.end),
      sections(v, b.start, b.end),
      signupSources(b.start, b.end),
      pool.query(
        `SELECT min(started_at) AS since,
                (SELECT count(*) FROM analytics_sessions WHERE is_internal AND started_at >= $1 AND started_at < $2) AS test_visits,
                (SELECT count(*) FROM analytics_sessions WHERE NOT is_internal AND human_at IS NULL AND started_at >= $1 AND started_at < $2) AS bot_visits
         FROM analytics_sessions`,
        [b.start, b.end],
      ),
      // Clues for visits with no referrer (migration 261).
      grouped(v, "s.app", b.start, b.end, 12, "s.app IS NOT NULL"),
      grouped(v, "split_part(s.found_via, ':', 1)", b.start, b.end, 10, "s.found_via IS NOT NULL"),
      pool.query(
        `SELECT substr(s.found_via, 7) AS text, count(*) AS n FROM analytics_sessions s
         WHERE s.started_at >= $1 AND s.started_at < $2 AND ${v} AND s.found_via LIKE 'other:%'
         GROUP BY 1 ORDER BY n DESC LIMIT 20`,
        [b.start, b.end],
      ),
      grouped(v, "s.landing_path", b.start, b.end, 15, "s.channel = 'direct'"),
    ]);
  return {
    range,
    bounds: { start: b.start.toISOString(), end: b.end.toISOString(), startDate: b.startDate, endDate: b.endDate },
    trackingSince: trackingSince.rows[0]?.since ? new Date(trackingSince.rows[0].since).toISOString() : null,
    includeInternal,
    testVisits: num(trackingSince.rows[0]?.test_visits),
    botVisits: num(trackingSince.rows[0]?.bot_visits),
    kpis: { current, previous },
    outcomes: { current: out, previous: outPrev },
    channels: channels.map((c) => ({ ...c, label: CHANNEL_LABELS[c.key as Channel] || c.key })),
    sources, campaigns, countries, cities, landingPages,
    pages: pageRows, clicks: clickRows, devices, browsers,
    daily: dailyRows, hourly: hourlyRows,
    contactFunnel: cFunnel, siteFunnel: sFunnel,
    sections: sectionRows, signupSources: signupRows,
    apps,
    foundVia: foundVia.map((g) => ({ ...g, label: FOUND_VIA_LABELS[g.key as FoundVia] || g.key })),
    foundViaOther: foundViaOther.rows.map((r) => ({ text: r.text as string, count: num(r.n) })),
    unknownPages,
  };
}

export async function getFirstPartyReport(range: RangeKey, includeInternal = false) {
  const base = await buildBaseReport(range, includeInternal);
  return { ...base, insights: buildInsights(base) };
}
