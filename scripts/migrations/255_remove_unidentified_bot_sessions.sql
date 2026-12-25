-- One-off cleanup of crawler noise: on 25 Dec 2026 a JavaScript-running
-- crawler from Germany produced ~150 one-second visits whose user agent
-- matched no real browser (recorded as 'Other'). Only that exact pattern
-- is removed: unknown browser, desktop, direct, a single page, at most 5 seconds,
-- never a contact. Real in-app browsers (Facebook/Instagram on iPhone) come
-- with a social referrer and are kept. The collector now rejects agents
-- with no real browser engine. Page views and events cascade.
DELETE FROM analytics_sessions
WHERE browser = 'Other' AND contact_id IS NULL AND channel = 'direct'
  AND device = 'desktop' AND pageviews <= 1 AND engaged_ms <= 5000;
DELETE FROM analytics_visitors v
WHERE v.contact_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM analytics_sessions s WHERE s.visitor_id = v.id);
