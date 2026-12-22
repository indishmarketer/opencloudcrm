-- Support loginless guest tool submissions with hashed tracking tokens,
-- submitter email resolution, badge placement tracking, and nullable
-- user_id columns across directory_tools, orders, and edit requests.
BEGIN;

ALTER TABLE directory_tools
  ALTER COLUMN submitted_by_user_id DROP NOT NULL;

ALTER TABLE directory_tools
  ADD COLUMN IF NOT EXISTS submitter_email TEXT,
  ADD COLUMN IF NOT EXISTS submitter_name TEXT,
  ADD COLUMN IF NOT EXISTS badge_page_url TEXT,
  ADD COLUMN IF NOT EXISTS submission_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS submission_token_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_guest_submission BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS idx_directory_tools_submission_token_hash
  ON directory_tools (submission_token_hash)
  WHERE submission_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_directory_tools_submitter_email
  ON directory_tools (lower(submitter_email))
  WHERE submitter_email IS NOT NULL;

-- Backfill submitter email and name for historical account-based submissions.
UPDATE directory_tools t
SET submitter_email = COALESCE(t.submitter_email, u.email),
    submitter_name = COALESCE(t.submitter_name, u.name)
FROM users u
WHERE t.submitted_by_user_id = u.id
  AND (t.submitter_email IS NULL OR t.submitter_name IS NULL);

-- Guest $5 listings do not require a users row to create or verify payment orders.
ALTER TABLE directory_listing_orders
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE directory_listing_orders
  ADD COLUMN IF NOT EXISTS submitter_email TEXT;

-- Guest owners can propose edits via verified/tokenized email flow without users row.
ALTER TABLE directory_tool_edits
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE directory_tool_edits
  ADD COLUMN IF NOT EXISTS submitter_email TEXT;

COMMIT;
