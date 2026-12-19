-- Form 4 ("Contact") stored its Name field as a plain "text" element, so
-- extractContactData() never copied the answer onto the contact's actual
-- name slot -- only full_name/first_name/last_name element types route
-- there (see src/lib/formsShape.ts contactTargetFor()). Every contact
-- captured through the live /contact page therefore kept a blank name in
-- the CRM even though the raw answer was visible in their form response.
--
-- This also turns off required email verification for the Contact form
-- (OTP friction is not wanted on a one-off query form -- the engine already
-- supports this per-form via verify_email) and adds the "email me
-- occasional updates" consent checkbox that signup/meeting-booking already
-- carry, wired to the new "email_consent" element type.

UPDATE forms
SET
  verify_email = false,
  fields = '[
    {"key":"name","type":"full_name","label":"Name","hidden":false,"options":"","required":true,"defaultValue":"","addToContact":true,"contactTarget":"full_name"},
    {"key":"email","type":"email","label":"Email","hidden":false,"options":"","required":true,"defaultValue":"","addToContact":true,"contactTarget":"email"},
    {"key":"message","type":"textarea","label":"Message","hidden":false,"options":"","required":true,"defaultValue":""},
    {"key":"email_consent","type":"email_consent","label":"Email me occasional updates, tips, and requests for feedback. You can unsubscribe anytime.","hidden":false,"options":"","required":false,"defaultValue":"true","addToContact":true,"contactTarget":"marketing_consent"}
  ]'::jsonb,
  elements = '[
    {"id":"elem_heading","type":"heading","headingText":"Contact us","headingLevel":"h2","headingAlign":"left","textContent":"","textMuted":false,"textAlign":"left","fieldKey":"","fieldLabel":"","fieldPlaceholder":"","fieldRequired":false,"fieldHidden":false,"fieldDefaultValue":"","fieldOptions":"","buttonLabel":"","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"},
    {"id":"elem_intro","type":"text","headingText":"","headingLevel":"h2","headingAlign":"left","textContent":"Send us a message and we''ll get back to you.","textMuted":true,"textAlign":"left","fieldKey":"","fieldLabel":"","fieldPlaceholder":"","fieldRequired":false,"fieldHidden":false,"fieldDefaultValue":"","fieldOptions":"","buttonLabel":"","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"},
    {"id":"elem_name","type":"full_name","headingText":"","headingLevel":"h2","headingAlign":"left","textContent":"","textMuted":false,"textAlign":"left","fieldKey":"name","fieldLabel":"Name","fieldPlaceholder":"","fieldRequired":true,"fieldHidden":false,"fieldDefaultValue":"","fieldOptions":"","buttonLabel":"","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"},
    {"id":"elem_email","type":"email","headingText":"","headingLevel":"h2","headingAlign":"left","textContent":"","textMuted":false,"textAlign":"left","fieldKey":"email","fieldLabel":"Email","fieldPlaceholder":"","fieldRequired":true,"fieldHidden":false,"fieldDefaultValue":"","fieldOptions":"","buttonLabel":"","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"},
    {"id":"elem_message","type":"textarea","headingText":"","headingLevel":"h2","headingAlign":"left","textContent":"","textMuted":false,"textAlign":"left","fieldKey":"message","fieldLabel":"Message","fieldPlaceholder":"","fieldRequired":true,"fieldHidden":false,"fieldDefaultValue":"","fieldOptions":"","buttonLabel":"","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"},
    {"id":"elem_email_consent","type":"email_consent","headingText":"","headingLevel":"h2","headingAlign":"left","textContent":"","textMuted":false,"textAlign":"left","fieldKey":"email_consent","fieldLabel":"Email me occasional updates, tips, and requests for feedback. You can unsubscribe anytime.","fieldPlaceholder":"","fieldRequired":false,"fieldHidden":false,"fieldDefaultValue":"true","fieldOptions":"","buttonLabel":"","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"},
    {"id":"elem_submit","type":"button","headingText":"","headingLevel":"h2","headingAlign":"left","textContent":"","textMuted":false,"textAlign":"left","fieldKey":"","fieldLabel":"","fieldPlaceholder":"","fieldRequired":false,"fieldHidden":false,"fieldDefaultValue":"","fieldOptions":"","buttonLabel":"Send message","buttonAlign":"full","buttonVariant":"primary","dividerSpacing":"md"}
  ]'::jsonb
WHERE id = 4;

-- Backfill contacts whose name got silently dropped by the bug above: the
-- raw answer survived as the "Name" extra form detail (contact_form_details),
-- or purely inside form_submissions when it was not even saved as a detail.
-- Only fills contacts.name where still blank, so nothing already entered
-- manually gets overwritten.
UPDATE contacts c
SET
  name = d.value,
  first_name = COALESCE(c.first_name, split_part(d.value, ' ', 1)),
  last_name = COALESCE(c.last_name, NULLIF(substr(d.value, length(split_part(d.value, ' ', 1)) + 2), ''))
FROM contact_form_details d
WHERE d.contact_id = c.id
  AND d.form_id = 4
  AND d.field_key = 'name'
  AND (c.name IS NULL OR c.name = '')
  AND d.value <> '';

UPDATE contacts c
SET
  name = s.answer,
  first_name = COALESCE(c.first_name, split_part(s.answer, ' ', 1)),
  last_name = COALESCE(c.last_name, NULLIF(substr(s.answer, length(split_part(s.answer, ' ', 1)) + 2), ''))
FROM (
  SELECT fs.contact_id, fs.field_values->>'name' AS answer
  FROM form_submissions fs
  WHERE fs.form_id = 4 AND fs.contact_id IS NOT NULL AND coalesce(fs.field_values->>'name', '') <> ''
) s
WHERE s.contact_id = c.id
  AND (c.name IS NULL OR c.name = '');

-- contact_submissions rows from this same bug also went in with name = ''
-- (the column is NOT NULL, so the bug produced an empty string, never a
-- null). Only touches rows still showing that empty string.
UPDATE contact_submissions cs
SET name = c.name
FROM contacts c
WHERE c.normalized_email = lower(trim(cs.email))
  AND cs.name = ''
  AND c.name IS NOT NULL AND c.name <> '';
