-- Clues for "direct" visits. In Dec 2026 one post (make-money-clipping-india)
-- drew ~10 visits a day, 88% with no referrer, while Search Console showed 0
-- impressions for it (web, Discover and News). Links opened from messaging
-- apps, AI chat apps and in-app browsers arrive without a referrer, so the
-- collector now keeps what is left:
--
--   app           the app the page was opened in (Instagram, Google app,
--                 "Android app (unnamed)"...), from the user agent or the
--                 X-Requested-With package name
--   user_agent    the raw user agent (capped), so new apps can be identified
--                 later from old visits
--   landing_query the landing link's query string minus anything sensitive
--                 (?si= means shared from the YouTube app, ?igsh= Instagram)
--   found_via     the visitor's own answer to "How did you find this page?",
--                 asked once, only of new visitors with an unknown source

ALTER TABLE analytics_sessions
  ADD COLUMN IF NOT EXISTS app text,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS landing_query text,
  ADD COLUMN IF NOT EXISTS found_via text;

ALTER TABLE analytics_visitors ADD COLUMN IF NOT EXISTS found_via text;
