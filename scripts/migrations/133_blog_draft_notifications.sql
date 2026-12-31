-- Blog draft notifications and the account email-change confirmation.
CREATE TABLE IF NOT EXISTS blog_draft_notification_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  initialized boolean NOT NULL DEFAULT false
);
INSERT INTO blog_draft_notification_state (id, initialized) VALUES (true, false)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS blog_draft_notifications (
  slug text PRIMARY KEY,
  first_seen_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO email_templates
  (key, category, label, description, subject, body_html, from_email, critical, track_opens, allowed_vars)
VALUES
  ('account-email-change', 'security', 'Confirm account email change',
   'Sent to the new address when a member asks to change their account email.',
   $s$Confirm your new {{site_name}} email address$s$,
   $b$<p>You asked to use this address for your {{site_name}} account.</p><p><a href="{{confirm_url}}">Confirm this email address</a></p><p>The link works for one hour. Until you open it, your account keeps using {{current_email}}.</p><p>If you did not ask for this, ignore this email and nothing changes.</p>$b$,
   'support@example.com', true, false, ARRAY['confirm_url','current_email'])
ON CONFLICT (key) DO NOTHING;
