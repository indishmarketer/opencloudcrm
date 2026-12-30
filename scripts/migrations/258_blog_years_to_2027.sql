-- Data: refresh the year in blog titles, excerpts and SEO fields to 2027.
-- Slugs (links) and article bodies are left alone. "since early 2025" is a
-- real date in the Coolify vs Dokploy excerpt, so it is skipped.
UPDATE blog_posts
SET
  title = regexp_replace(title, '(?<!since early )\m(2025|2026)\M', '2027', 'g'),
  meta_title = regexp_replace(meta_title, '(?<!since early )\m(2025|2026)\M', '2027', 'g'),
  excerpt = regexp_replace(excerpt, '(?<!since early )\m(2025|2026)\M', '2027', 'g'),
  meta_description = regexp_replace(meta_description, '(?<!since early )\m(2025|2026)\M', '2027', 'g'),
  updated_at = now()
WHERE concat_ws(' ', title, meta_title, excerpt, meta_description) ~ '(?<!since early )\m(2025|2026)\M';
