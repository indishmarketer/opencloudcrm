-- The server directory is now public (owner approved 2026-12-22). Remove the
-- owner-added "/servers" Disallow lines that were saved while it was in review,
-- leaving every other custom crawl rule untouched.
BEGIN;
UPDATE site_settings
SET value = jsonb_set(
      value::jsonb,
      '{robotsExtraDisallow}',
      COALESCE((SELECT jsonb_agg(p) FROM jsonb_array_elements_text(value::jsonb -> 'robotsExtraDisallow') AS p
                WHERE p !~ '^/servers(/|$)'), '[]'::jsonb)
    )::text,
    updated_at = now()
WHERE key = 'site_crawl_settings'
  AND jsonb_typeof(value::jsonb -> 'robotsExtraDisallow') = 'array';
COMMIT;
