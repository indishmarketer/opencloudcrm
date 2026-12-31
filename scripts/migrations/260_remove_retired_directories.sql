-- Removes two retired features (a software tools directory and a hosting
-- server directory) from the database:
-- their tables and functions, the pages, settings, workflows and API token
-- scopes that belonged to them, and visit history on their pages.
-- Safe on a fresh install, where none of it exists.

-- Visit history. Page views and events on the removed pages go; a session
-- that started or ended there now starts or ends at the visitor's nearest
-- remaining page, and a session left with no pages at all is removed.
DELETE FROM analytics_pageviews WHERE path ~ '^/(tools|servers)(/|$)';
DELETE FROM analytics_events
WHERE path ~ '^/(tools|servers)(/|$)'
   OR target ~ '^(https?://[^/]+)?/(tools|servers)(/|$|\?)';
UPDATE analytics_pageviews SET previous_path = NULL WHERE previous_path ~ '^/(tools|servers)(/|$)';
DELETE FROM analytics_sessions s
WHERE (s.landing_path ~ '^/(tools|servers)(/|$)' OR s.exit_path ~ '^/(tools|servers)(/|$)')
  AND NOT EXISTS (SELECT 1 FROM analytics_pageviews p WHERE p.session_id = s.id);
UPDATE analytics_sessions s
SET landing_path = (SELECT p.path FROM analytics_pageviews p WHERE p.session_id = s.id ORDER BY p.started_at, p.seq LIMIT 1)
WHERE s.landing_path ~ '^/(tools|servers)(/|$)';
UPDATE analytics_sessions s
SET exit_path = (SELECT p.path FROM analytics_pageviews p WHERE p.session_id = s.id ORDER BY p.started_at DESC, p.seq DESC LIMIT 1)
WHERE s.exit_path ~ '^/(tools|servers)(/|$)';
DELETE FROM attribution_events WHERE landing_page ~ '^/(tools|directory|servers)(/|$)';
-- Cached Search Console / Bing / GA4 reports listed these pages; they
-- refill on the next refresh.
DELETE FROM analytics_cache;

-- Records that belonged to tool submissions.
DELETE FROM contact_activities WHERE source = 'directory_tools' OR activity_type = 'tool_submitted';
DELETE FROM automation_workflows WHERE trigger_key LIKE 'directory_tool.%' OR graph::text LIKE '%directory_tool.%';
DELETE FROM webhook_outbox_events WHERE event_type LIKE 'directory_tool.%';
DELETE FROM site_pages WHERE kind = 'tool' OR path ~ '^/(tools|servers)(/|$)';

-- Settings.
DELETE FROM site_settings
WHERE key IN ('server_search_settings', 'server_finder_content', 'directory_listing_price_usd');
UPDATE site_settings
SET value = jsonb_set(
      (value::jsonb) #- '{senders,directory}',
      '{usernames}',
      COALESCE((SELECT jsonb_agg(u) FROM jsonb_array_elements(value::jsonb -> 'usernames') AS u WHERE u <> '"tools"'), '[]'::jsonb)
    )::text
WHERE key = 'email_settings' AND value::jsonb ? 'senders';

-- API token permissions for the removed areas.
UPDATE api_tokens
SET scopes = ARRAY(SELECT s FROM unnest(scopes) AS s WHERE s !~ '^(directory|directory_admin|servers):')
WHERE array_to_string(scopes, ',') ~ '(^|,)(directory|directory_admin|servers):';

-- Tables and functions.
DO $$
DECLARE fn regprocedure;
BEGIN
  FOR fn IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
              AND p.proname IN ('sync_tool_submission_activity', 'refresh_server_directory_product', 'sync_server_directory_documents')
  LOOP
    EXECUTE format('DROP FUNCTION %s CASCADE', fn);
  END LOOP;
END $$;
DROP TABLE IF EXISTS
  directory_listing_orders, directory_tool_edits, directory_tool_questions, directory_tools, directory_categories,
  server_ai_cache, server_ai_health, server_ai_sessions, server_ai_settings_audit, server_ai_tokens, server_ai_usage,
  server_audit_events, server_content_revisions, server_directory_documents, server_directory_version,
  server_import_alert_states, server_import_candidates, server_import_config_audit, server_import_runs,
  server_import_scheduler_state, server_offer_import_links, server_price_observations, server_price_sources,
  server_offers, server_plans, server_providers
CASCADE;

-- The migration files that built these features are gone from the repo;
-- forget that they ran.
DELETE FROM schema_migrations WHERE filename IN (
  '021_tools_directory.sql', '024_directory_user_submissions.sql', '106_directory_review_flow.sql',
  '107_directory_screenshot_alts.sql', '108_directory_tool_content.sql', '113_directory_repostit.sql',
  '131_directory_listing_tiers.sql', '133_directory_listing_checkout.sql', '135_directory_more_categories.sql', '136_directory_marketing_categories.sql',
  '193_remove_tool_directory_fixed_emails.sql', '238_server_catalog.sql', '239_server_pricing_imports.sql',
  '240_server_catalog_content.sql', '241_server_provider_logo_reference.sql', '242_server_directory_editorial.sql',
  '243_server_directory_ai.sql', '244_retire_server_pricing_imports.sql', '245_server_product_destinations.sql',
  '246_directory_tool_details_and_questions.sql', '247_enrich_directory_tools.sql', '248_guest_tool_submissions.sql',
  '249_unblock_servers_in_crawl_settings.sql', '250_remove_server_dashes.sql'
);

-- The account welcome email listed tool submissions (and the long-gone
-- community and products) among what a member can do.
UPDATE email_flow_steps
SET body_html = replace(body_html,
  'join courses, participate in the community, submit tools, and try our products from one profile.',
  'join courses and track your progress from one profile.')
WHERE body_html LIKE '%submit tools%';

-- Pages can now only be site pages or course sections.
ALTER TABLE site_pages DROP CONSTRAINT IF EXISTS site_pages_kind_check;
ALTER TABLE site_pages ADD CONSTRAINT site_pages_kind_check CHECK (kind IN ('page', 'course'));

-- Emails sent about tool submissions, with their open/click events.
DELETE FROM email_events
WHERE template_key LIKE 'tool-submission%'
   OR delivery_id IN (SELECT id FROM email_deliveries WHERE template_key LIKE 'tool-submission%');
DELETE FROM email_deliveries d
WHERE d.template_key LIKE 'tool-submission%'
  AND NOT EXISTS (SELECT 1 FROM newsletter_sends x WHERE x.email_delivery_id = d.id)
  AND NOT EXISTS (SELECT 1 FROM email_flow_scheduled x WHERE x.email_delivery_id = d.id)
  AND NOT EXISTS (SELECT 1 FROM review_requests x WHERE x.email_delivery_id = d.id)
  AND NOT EXISTS (SELECT 1 FROM contact_email_scheduled x WHERE x.email_delivery_id = d.id);

-- Console alerts, sources and indexing records for the removed pages.
DELETE FROM system_alerts WHERE kind = 'tool_submitted';
DELETE FROM contact_sources WHERE path ~ '^/(tools|servers)(/|$)';
DELETE FROM page_sources WHERE path ~ '^/(tools|servers)(/|$)';
DELETE FROM indexed_urls WHERE url ~ '^https?://[^/]+/(tools|servers)(/|$|\?)';

-- A visitor whose first page was a removed page now starts at their
-- first remaining page.
UPDATE analytics_visitors v
SET first_landing_path = (SELECT p.path FROM analytics_pageviews p WHERE p.visitor_id = v.id ORDER BY p.started_at, p.seq LIMIT 1)
WHERE v.first_landing_path ~ '^/(tools|servers)(/|$)';

-- The same welcome-email sentence lives inside the workflow that sends it.
UPDATE automation_workflows
SET graph = replace(graph::text,
  'join courses, participate in the community, submit tools, and try our products from one profile.',
  'join courses and track your progress from one profile.')::jsonb
WHERE graph::text LIKE '%submit tools%';
