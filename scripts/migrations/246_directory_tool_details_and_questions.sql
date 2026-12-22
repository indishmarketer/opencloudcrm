-- Rich structured fields for the revamped tools directory cards and tool
-- detail pages, plus visitor Q&A submissions ("Ask a Question").
ALTER TABLE directory_tools
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3,2) CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5)),
  ADD COLUMN IF NOT EXISTS review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  ADD COLUMN IF NOT EXISTS pricing_summary TEXT,
  ADD COLUMN IF NOT EXISTS pricing_note TEXT,
  ADD COLUMN IF NOT EXISTS highlights TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS who_its_for TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS limitations TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS quick_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS directory_tool_questions (
  id SERIAL PRIMARY KEY,
  tool_id INTEGER NOT NULL REFERENCES directory_tools(id) ON DELETE CASCADE,
  asker_name TEXT NOT NULL,
  asker_email TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered', 'dismissed')),
  answered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_directory_tool_questions_tool ON directory_tool_questions(tool_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_directory_tool_questions_status ON directory_tool_questions(status, created_at DESC);
