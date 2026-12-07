-- Reusable CTA blocks for blog posts. A post's html stays one HTML blob,
-- but a CTA dropped into it is a `<div data-cta-block="ID"></div>`
-- placeholder that gets expanded against this table at render time
-- (src/lib/blogCtaBlocks.ts), so its heading/buttons/icons/links are
-- editable as structured fields -- in the console or over the API/MCP --
-- instead of hand-edited raw HTML.
CREATE TABLE blog_cta_blocks (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  heading_plain text NOT NULL DEFAULT '',
  heading_accent text NOT NULL DEFAULT '',
  subheading text NOT NULL DEFAULT '',
  disclosure text NOT NULL DEFAULT '',
  buttons jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
