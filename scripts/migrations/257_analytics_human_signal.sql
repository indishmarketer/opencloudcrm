-- A visit only counts once it shows a sign of a real person. Automated
-- browsers that run JavaScript but pose as normal Chrome (cloud servers in
-- Singapore, launch-directory checkers that open the homepage on a phone and
-- a Mac at the same second) load one page and do nothing else. On 27 Dec 2026
-- we recorded 69 visits against GA4's 21; only 26 showed any activity.
--
-- human_at is set by the collector on the first real interaction (scroll,
-- tap, click, key press), a second page, 10+ seconds of reading, or becoming
-- a contact. Reports hide sessions where it is NULL. Nothing is deleted, so
-- the rule can be changed later.

ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS human_at timestamptz;

-- Existing visits: same signals, from what was recorded.
UPDATE analytics_sessions
SET human_at = started_at
WHERE human_at IS NULL
  AND (engaged_ms > 0 OR events > 0 OR pageviews > 1 OR lead_type IS NOT NULL OR contact_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_human
  ON analytics_sessions (started_at DESC) WHERE human_at IS NOT NULL;
