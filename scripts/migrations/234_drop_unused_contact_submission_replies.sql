-- contact_submission_replies and contact_submissions' replied_at/reply_text
-- columns existed only for the Support section's reply flow, now deleted
-- and replaced by form_submission_replies (migration 233). Nothing in the
-- codebase reads or writes any of these three any more -- confirmed by
-- grepping src/ for both the table name and the two column names before
-- writing this. The rest of contact_submissions (name/email/message/
-- user_id/created_at) stays: it's still read by the dashboard's total-
-- messages count, the email segment builder's "has submitted the contact
-- form" filter, contact deletion cleanup, and the contact_form.submitted
-- webhook trigger.
DROP TABLE IF EXISTS contact_submission_replies;
ALTER TABLE contact_submissions DROP COLUMN IF EXISTS replied_at;
ALTER TABLE contact_submissions DROP COLUMN IF EXISTS reply_text;
