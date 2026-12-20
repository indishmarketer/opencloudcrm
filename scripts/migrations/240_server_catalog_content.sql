-- Provider logos, searchable plan names, and versioned finder content.
ALTER TABLE server_providers ADD COLUMN logo_url TEXT;
ALTER TABLE server_plans ADD COLUMN search_keywords TEXT[] NOT NULL DEFAULT '{}';
CREATE TABLE server_content_revisions (
  id BIGSERIAL PRIMARY KEY,
  version INTEGER NOT NULL UNIQUE,
  content JSONB NOT NULL,
  actor_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
