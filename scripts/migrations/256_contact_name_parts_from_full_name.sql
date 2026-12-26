-- Every contact with a full name also gets a first and last name.
-- Rule: the first word is the first name and, when there are two or more
-- words, the last word is the last name ("Mary Ann Smith" -> Mary / Smith).
-- A single word fills only the first name. A part that is already set is
-- never overwritten, so an owner's or a form's own first/last name wins.
-- Done as a trigger so every path that writes contacts (ensureContact, the
-- users/newsletter/submission sync triggers, console edits, imports) gets
-- it, then the existing rows are backfilled.

CREATE OR REPLACE FUNCTION fill_contact_name_parts() RETURNS trigger AS $$
DECLARE
  full_name text;
  parts text[];
BEGIN
  full_name := btrim(regexp_replace(COALESCE(NEW.name, ''), '\s+', ' ', 'g'));
  -- An email address saved as the name is not a name.
  IF full_name = '' OR position('@' IN full_name) > 0 THEN
    RETURN NEW;
  END IF;
  parts := string_to_array(full_name, ' ');
  IF NULLIF(btrim(COALESCE(NEW.first_name, '')), '') IS NULL THEN
    NEW.first_name := left(parts[1], 100);
  END IF;
  IF NULLIF(btrim(COALESCE(NEW.last_name, '')), '') IS NULL AND array_length(parts, 1) > 1 THEN
    NEW.last_name := left(parts[array_length(parts, 1)], 100);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_fill_contact_name_parts ON contacts;
CREATE TRIGGER trg_fill_contact_name_parts
BEFORE INSERT OR UPDATE OF name, first_name, last_name ON contacts
FOR EACH ROW EXECUTE FUNCTION fill_contact_name_parts();

-- Backfill: touching name fires the trigger for rows still missing a part.
UPDATE contacts SET name = name
WHERE NULLIF(btrim(COALESCE(name, '')), '') IS NOT NULL
  AND (NULLIF(btrim(COALESCE(first_name, '')), '') IS NULL
       OR NULLIF(btrim(COALESCE(last_name, '')), '') IS NULL);
