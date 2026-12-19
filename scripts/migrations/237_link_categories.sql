-- Folders for the link shortener: a link can sit in any number of
-- categories (VPS affiliate links, AI tools, YouTube videos, ...), which is
-- why this is a many-to-many join rather than a category_id column on
-- short_links.
CREATE TABLE IF NOT EXISTS link_categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_link_categories_name ON link_categories (lower(name));

CREATE TABLE IF NOT EXISTS link_category_links (
  category_id INTEGER NOT NULL REFERENCES link_categories(id) ON DELETE CASCADE,
  link_id BIGINT NOT NULL REFERENCES short_links(id) ON DELETE CASCADE,
  PRIMARY KEY (category_id, link_id)
);
CREATE INDEX IF NOT EXISTS idx_link_category_links_link ON link_category_links(link_id);
