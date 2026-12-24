-- First-party website analytics. GA4 and Clarity stay as cross-checks, but
-- these tables are the source of truth for "who came, from where, what did
-- they read, and did they become a contact". Raw IP addresses are never
-- stored: country/region/city come from Cloudflare's edge headers, and the
-- IP is only compared against analytics_exclusions at collection time.

CREATE TABLE IF NOT EXISTS analytics_visitors (
  id UUID PRIMARY KEY,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  identified_at TIMESTAMPTZ,
  first_channel TEXT,
  first_source TEXT,
  first_landing_path TEXT,
  country TEXT,
  sessions_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_analytics_visitors_contact ON analytics_visitors(contact_id) WHERE contact_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS analytics_sessions (
  id UUID PRIMARY KEY,
  visitor_id UUID NOT NULL REFERENCES analytics_visitors(id) ON DELETE CASCADE,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_new_visitor BOOLEAN NOT NULL DEFAULT false,
  landing_path TEXT,
  exit_path TEXT,
  referrer TEXT,
  referrer_host TEXT,
  channel TEXT NOT NULL DEFAULT 'direct',
  source TEXT,
  medium TEXT,
  campaign TEXT,
  term TEXT,
  content TEXT,
  click_id TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  device TEXT,
  browser TEXT,
  os TEXT,
  language TEXT,
  pageviews INTEGER NOT NULL DEFAULT 0,
  events INTEGER NOT NULL DEFAULT 0,
  engaged_ms BIGINT NOT NULL DEFAULT 0,
  max_scroll INTEGER NOT NULL DEFAULT 0,
  -- A lead is a session in which the visitor became (or was recognised as)
  -- a CRM contact. lead_type says how: new contact or a returning one.
  lead_type TEXT
);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_started ON analytics_sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_sessions(visitor_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_contact ON analytics_sessions(contact_id, started_at DESC) WHERE contact_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS analytics_pageviews (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES analytics_sessions(id) ON DELETE CASCADE,
  visitor_id UUID NOT NULL,
  path TEXT NOT NULL,
  title TEXT,
  previous_path TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  engaged_ms BIGINT NOT NULL DEFAULT 0,
  max_scroll INTEGER NOT NULL DEFAULT 0,
  seq INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_analytics_pageviews_started ON analytics_pageviews(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_pageviews_session ON analytics_pageviews(session_id, seq);
CREATE INDEX IF NOT EXISTS idx_analytics_pageviews_path ON analytics_pageviews(path, started_at DESC);

CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES analytics_sessions(id) ON DELETE CASCADE,
  visitor_id UUID NOT NULL,
  pageview_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  type TEXT NOT NULL,
  path TEXT,
  target TEXT,
  label TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_analytics_events_time ON analytics_events(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(type, occurred_at DESC);

-- IPs / CIDR ranges whose traffic is never recorded (the owner's own
-- connection). Matching visitors also get a cookie that stops GA4 and
-- Clarity from loading, so the third-party numbers stay clean too.
CREATE TABLE IF NOT EXISTS analytics_exclusions (
  id SERIAL PRIMARY KEY,
  cidr TEXT NOT NULL UNIQUE,
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Per-day call counter for quota-limited external APIs (Clarity allows
-- 10 export calls per project per day).
CREATE TABLE IF NOT EXISTS analytics_api_quota (
  source TEXT NOT NULL,
  day DATE NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (source, day)
);

-- Connector settings edited from /console/analytics (Clarity project id and
-- tokens, Yandex token). Secret values are stored encrypted by the app.
CREATE TABLE IF NOT EXISTS analytics_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS analytics_ai_summaries (
  id SERIAL PRIMARY KEY,
  range_key TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_analytics_ai_summaries_created ON analytics_ai_summaries(created_at DESC);
