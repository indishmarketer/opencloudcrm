-- Inbound webhook leads (POST /api/webhooks/<slug>) were created through
-- recordContactActivity, which did not set a contact source, so every one of
-- them landed with the default source 'synced'. The console renders 'synced'
-- as "Unknown", which is why verified leads arriving straight from the webhook
-- showed up with no real source. Going forward the route tags them
-- source='webhook' with a "Webhook" source row (see src/lib/contacts.ts and
-- src/app/api/webhooks/[slug]/route.ts); this backfills the ones already in.
--
-- The webhook slug itself still lives on each contact_activities row
-- (activity_type='webhook_lead', source=<slug>) and is surfaced separately in
-- the console, so nothing is lost by labelling the contact source "Webhook".

-- 1. Promote the weak default source to 'webhook' for any contact whose record
--    carries an inbound webhook lead. Only 'synced'/'email' are touched, so a
--    contact that also has a real earlier source (newsletter, account, a form)
--    keeps it: the webhook was not their first touch.
UPDATE contacts c
SET source = 'webhook', updated_at = now()
WHERE c.source IN ('synced', 'email')
  AND EXISTS (
    SELECT 1 FROM contact_activities ca
    WHERE ca.contact_id = c.id AND ca.activity_type = 'webhook_lead'
  );

-- 2. Give those contacts an owner-visible "Webhook" source row (the list and
--    the contact detail read contact_sources first). Date it to their first
--    webhook lead so first-touch ordering stays correct, and skip any contact
--    that already has a source row so a real earlier source is never displaced.
--    The unique index on (contact_id, lower(label)) plus ON CONFLICT keeps this
--    safe to re-run.
INSERT INTO contact_sources (contact_id, label, path, created_at)
SELECT c.id, 'Webhook', NULL, COALESCE(MIN(ca.occurred_at), c.first_seen_at, now())
FROM contacts c
JOIN contact_activities ca ON ca.contact_id = c.id AND ca.activity_type = 'webhook_lead'
WHERE c.source = 'webhook'
  AND NOT EXISTS (SELECT 1 FROM contact_sources cs WHERE cs.contact_id = c.id)
GROUP BY c.id, c.first_seen_at
ON CONFLICT DO NOTHING;
