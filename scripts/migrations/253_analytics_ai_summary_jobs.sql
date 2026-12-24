-- AI summaries run in the background: a slow model used to outlast the
-- edge proxy's request timeout, which returned an HTML error page. A row is
-- created as 'running' and the console polls it until 'done' or 'failed'.
ALTER TABLE analytics_ai_summaries ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'done';
ALTER TABLE analytics_ai_summaries ADD COLUMN IF NOT EXISTS error TEXT;
ALTER TABLE analytics_ai_summaries ALTER COLUMN summary DROP NOT NULL;
