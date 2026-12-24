-- The owner's own visits (console browser or an excluded IP) are now kept
-- as "test visits" instead of being dropped, so the owner can check that
-- tracking works. Reports hide them by default with a toggle.
-- Clarity was removed from the site (third-party script weight); drop its
-- connector settings and cached data.
ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS is_internal BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_internal ON analytics_sessions(started_at DESC) WHERE NOT is_internal;

DELETE FROM analytics_settings WHERE key IN ('clarityProjectId', 'clarityApiToken');
DELETE FROM analytics_cache WHERE key LIKE 'clarity:%';
DELETE FROM analytics_api_quota WHERE source = 'clarity';
