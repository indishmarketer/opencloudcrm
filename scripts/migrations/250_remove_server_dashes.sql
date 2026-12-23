-- Remove em dashes, spaced en dashes, and double-hyphen prose dashes from Server Directory
-- public content (directory page FAQs/sections, provider profiles, plans, specs, and Q&A).

CREATE FUNCTION _clean_server_prose_250(val TEXT) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE cleaned TEXT;
BEGIN
  IF val IS NULL OR val ~* '^\s*https?://' THEN
    RETURN val;
  END IF;
  cleaned := val;
  -- Replace em dashes (U+2014) cleanly with comma+space or clean separator
  cleaned := regexp_replace(cleaned, '\s*' || chr(8212) || '\s*', ', ', 'g');
  -- Replace double-hyphen prose dashes (e.g. " -- ") with comma+space
  cleaned := regexp_replace(cleaned, '\s+--\s+', ', ', 'g');
  -- Replace spaced en dashes between non-digits cleanly
  cleaned := regexp_replace(cleaned, '([^0-9\s])\s+' || chr(8211) || '\s+([^0-9\s])', '\1, \2', 'g');
  -- Tidy accidental double commas
  cleaned := regexp_replace(cleaned, ',\s*,', ',', 'g');
  RETURN cleaned;
END $$;

CREATE FUNCTION _clean_server_jsonb_250(data JSONB, current_key TEXT DEFAULT '') RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE t TEXT;
BEGIN
  IF data IS NULL THEN
    RETURN NULL;
  END IF;
  t := jsonb_typeof(data);
  IF t = 'string' THEN
    IF current_key IN ('source_url', 'url', 'website_url', 'affiliate_url', 'logo_url', 'reference_url', 'slug', 'checked_at', 'period', 'currency') THEN
      RETURN data;
    END IF;
    RETURN to_jsonb(_clean_server_prose_250(data #>> '{}'));
  ELSIF t = 'array' THEN
    RETURN coalesce((SELECT jsonb_agg(_clean_server_jsonb_250(elem, current_key)) FROM jsonb_array_elements(data) AS elem), '[]'::jsonb);
  ELSIF t = 'object' THEN
    RETURN coalesce((SELECT jsonb_object_agg(k, _clean_server_jsonb_250(v, k)) FROM jsonb_each(data) AS j(k, v)), '{}'::jsonb);
  END IF;
  RETURN data;
END $$;

UPDATE server_providers
SET
  description = _clean_server_prose_250(description),
  content = _clean_server_jsonb_250(content),
  version = version + 1,
  updated_at = now()
WHERE description IS DISTINCT FROM _clean_server_prose_250(description)
   OR content IS DISTINCT FROM _clean_server_jsonb_250(content);

UPDATE server_plans
SET
  description = _clean_server_prose_250(description),
  content = _clean_server_jsonb_250(content),
  version = version + 1,
  updated_at = now()
WHERE description IS DISTINCT FROM _clean_server_prose_250(description)
   OR content IS DISTINCT FROM _clean_server_jsonb_250(content);

UPDATE site_settings
SET
  value = (_clean_server_jsonb_250(value::jsonb))::text,
  updated_at = now()
WHERE key = 'server_finder_content'
  AND value IS NOT NULL
  AND value ~ '^\s*\{'
  AND value::jsonb IS DISTINCT FROM _clean_server_jsonb_250(value::jsonb);

DROP FUNCTION _clean_server_jsonb_250(JSONB, TEXT);
DROP FUNCTION _clean_server_prose_250(TEXT);
