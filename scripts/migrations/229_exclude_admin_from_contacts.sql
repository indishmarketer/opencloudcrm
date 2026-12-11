-- The console owner (and any other staff address added here) is not a lead.
-- They already have full access to everything, so an account signup, an
-- OAuth (GitHub/Google) login, a newsletter opt-in or a contact-form message
-- from the owner's own address must never show up in Contacts. This happened
-- because every users / newsletter_subscribers / contact_submissions write
-- fires a trigger that auto-creates the canonical contact (migration 042),
-- entirely in the database and independent of application code. Guarding only
-- the app (src/lib/contacts.ts ensureContact) is therefore not enough; the
-- triggers below must skip the same addresses.
--
-- The exclusion is a tiny data-driven list rather than a hardcoded literal so
-- the set is auditable and extensible. It is seeded with the owner address.
-- NOTE: the application layer excludes the owner via the ADMIN_EMAIL env var
-- (ensureContact), so this seed must stay in sync with ADMIN_EMAIL. If the
-- owner address ever changes, update ADMIN_EMAIL and this table together.

CREATE TABLE IF NOT EXISTS contact_sync_exclusions (
  email      text PRIMARY KEY,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO contact_sync_exclusions (email, note)
VALUES ('info@indishmarketer.com', 'Console owner / admin -- staff, never a CRM contact')
ON CONFLICT (email) DO NOTHING;

-- True when an address must never become a contact. lower(trim(...)) matches
-- how the sync triggers and ensureContact normalize emails.
CREATE OR REPLACE FUNCTION contact_is_excluded(addr text) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM contact_sync_exclusions WHERE email = lower(trim(addr))
  );
$$ LANGUAGE sql STABLE;

-- Re-create the three contact-creating sync functions from migration 042,
-- identical except for a single early-out: an excluded address is skipped
-- before any contact row is touched. The activity-only trigger
-- (sync_user_activity) needs no change -- it only writes when a contact
-- already exists, which an excluded address never will.

CREATE OR REPLACE FUNCTION sync_user_contact() RETURNS trigger AS $$
DECLARE synced_contact_id BIGINT;
BEGIN
  IF contact_is_excluded(NEW.email) THEN RETURN NEW; END IF;
  INSERT INTO contacts (email, normalized_email, user_id, name, first_seen_at, last_seen_at)
  VALUES (lower(trim(NEW.email)), lower(trim(NEW.email)), NEW.id, NEW.name, NEW.created_at, now())
  ON CONFLICT (normalized_email) DO UPDATE SET
    user_id = EXCLUDED.user_id,
    name = COALESCE(EXCLUDED.name, contacts.name),
    last_seen_at = now(), updated_at = now()
  RETURNING id INTO synced_contact_id;
  INSERT INTO contact_activities (contact_id, activity_type, source, source_record_id, occurred_at)
  VALUES (synced_contact_id, 'account_created', 'users', NEW.id::text, NEW.created_at)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_newsletter_contact() RETURNS trigger AS $$
DECLARE synced_contact_id BIGINT;
BEGIN
  IF contact_is_excluded(NEW.email) THEN RETURN NEW; END IF;
  INSERT INTO contacts (email, normalized_email, user_id, name, marketing_status, first_seen_at, last_seen_at)
  VALUES (
    lower(trim(NEW.email)), lower(trim(NEW.email)), NEW.user_id, NEW.name,
    CASE WHEN NEW.unsubscribed_at IS NOT NULL THEN 'unsubscribed'
         WHEN NEW.verified THEN 'subscribed' ELSE 'pending' END,
    NEW.created_at, now()
  )
  ON CONFLICT (normalized_email) DO UPDATE SET
    user_id = COALESCE(contacts.user_id, EXCLUDED.user_id),
    name = COALESCE(EXCLUDED.name, contacts.name),
    marketing_status = EXCLUDED.marketing_status,
    last_seen_at = now(), updated_at = now()
  RETURNING id INTO synced_contact_id;
  INSERT INTO contact_activities (contact_id, activity_type, source, source_record_id, metadata, occurred_at)
  VALUES (synced_contact_id, 'newsletter_status', 'newsletter_subscribers', NEW.id::text,
          jsonb_build_object('verified', NEW.verified, 'unsubscribed', NEW.unsubscribed_at IS NOT NULL), NEW.created_at)
  ON CONFLICT (source, source_record_id, activity_type) DO UPDATE SET metadata = EXCLUDED.metadata;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_submission_contact() RETURNS trigger AS $$
DECLARE synced_contact_id BIGINT;
BEGIN
  IF contact_is_excluded(NEW.email) THEN RETURN NEW; END IF;
  INSERT INTO contacts (email, normalized_email, user_id, name, first_seen_at, last_seen_at)
  VALUES (lower(trim(NEW.email)), lower(trim(NEW.email)), NEW.user_id, NEW.name, NEW.created_at, now())
  ON CONFLICT (normalized_email) DO UPDATE SET
    user_id = COALESCE(contacts.user_id, EXCLUDED.user_id),
    name = COALESCE(contacts.name, EXCLUDED.name),
    last_seen_at = now(), updated_at = now()
  RETURNING id INTO synced_contact_id;
  INSERT INTO contact_activities (contact_id, activity_type, source, source_record_id, occurred_at)
  VALUES (synced_contact_id, 'contact_message', 'contact_submissions', NEW.id::text, NEW.created_at)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Remove any contact already created for an excluded address (e.g. the owner
-- contact created by a past GitHub signup). All foreign keys that reference
-- contacts are ON DELETE CASCADE or ON DELETE SET NULL, so this cleanly drops
-- the contact, its contact_sources and contact_activities, and nulls out the
-- contact_id on history rows (email deliveries, bookings, etc.). The owner's
-- users / newsletter_subscribers rows are deliberately left untouched -- they
-- still need their login; the guarded triggers simply stop recreating the
-- contact from them.
DELETE FROM contacts
WHERE normalized_email IN (SELECT email FROM contact_sync_exclusions);
