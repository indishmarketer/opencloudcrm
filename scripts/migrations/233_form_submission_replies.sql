-- Replies to a form response, generalised across every form (not just the
-- seeded Contact one) -- this is what Console -> Support used to do for
-- contact_submissions alone. Support is being removed as a separate
-- section; replying now lives on the response itself inside Forms.
CREATE TABLE IF NOT EXISTS form_submission_replies (
  id SERIAL PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES form_submissions(id) ON DELETE CASCADE,
  admin_email TEXT NOT NULL,
  from_email TEXT NOT NULL,
  message TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_form_submission_replies_submission
  ON form_submission_replies(submission_id, sent_at);
