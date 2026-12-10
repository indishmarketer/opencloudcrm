-- Link shortener. The owner creates short links at the site root
-- (indishmarketer.com/<slug>) that 302-redirect to any external
-- destination -- affiliate links especially -- so the public URL stays
-- short and clean while the long, messy referral URL (with its ?ref=...
-- query string) is stored here untouched and handed to the browser intact.
--
-- Resolution happens in src/proxy.ts (which runs before filesystem
-- routes), so a slug here could otherwise shadow a real page/route; slug
-- creation is guarded against reserved routes and existing pages in
-- src/lib/shortLinks.ts. A 302 (not 301) is used deliberately so browsers
-- never cache the redirect and every click re-hits the server to be
-- counted.
CREATE TABLE short_links (
  id bigserial PRIMARY KEY,
  slug text NOT NULL,
  destination_url text NOT NULL,
  label text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Case-insensitive uniqueness: /Higgsfield and /higgsfield are the same link.
CREATE UNIQUE INDEX short_links_slug_key ON short_links (lower(slug));

-- One row per click. Country comes from Cloudflare's cf-ipcountry header,
-- source is the referring platform classified from the Referer header
-- (see classifySource in src/lib/shortLinks.ts). No IP is stored.
CREATE TABLE short_link_clicks (
  id bigserial PRIMARY KEY,
  link_id bigint NOT NULL REFERENCES short_links(id) ON DELETE CASCADE,
  clicked_at timestamptz NOT NULL DEFAULT now(),
  country text,
  source text,
  referrer text,
  user_agent text
);
CREATE INDEX short_link_clicks_link_time ON short_link_clicks (link_id, clicked_at DESC);

-- Sales/conversions the owner reports by hand against a link, so the
-- dashboard can show which placement actually earned, not just clicks.
CREATE TABLE short_link_conversions (
  id bigserial PRIMARY KEY,
  link_id bigint NOT NULL REFERENCES short_links(id) ON DELETE CASCADE,
  amount numeric(14,2),
  currency text NOT NULL DEFAULT 'USD',
  note text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text
);
CREATE INDEX short_link_conversions_link ON short_link_conversions (link_id, occurred_at DESC);
