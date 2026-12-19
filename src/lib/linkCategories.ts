import { pool } from "@/lib/db";
import { countryName } from "@/lib/countries";
import { type LinkAnalytics, type ShortLinkWithStats } from "@/lib/shortLinks";

/** Folders for the link shortener. A link can sit in any number of
 * categories (see migration 237) -- the join table is the source of
 * truth, this module is the one place it's read/written from. */

export type LinkCategory = {
  id: number;
  name: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type LinkCategoryWithStats = LinkCategory & {
  link_count: number;
  total_clicks: number;
  clicks_28d: number;
};

export type LinkCategoryRef = { id: number; name: string };

export function normalizeCategoryName(raw: unknown): string {
  return String(raw ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
}

export async function listCategories(): Promise<LinkCategoryWithStats[]> {
  const result = await pool.query<LinkCategoryWithStats>(
    `SELECT cat.*,
            COUNT(DISTINCT cl.link_id)::int AS link_count,
            COALESCE(COUNT(c.id), 0)::int AS total_clicks,
            COALESCE(COUNT(c.id) FILTER (WHERE c.clicked_at >= now() - interval '28 days'), 0)::int AS clicks_28d
       FROM link_categories cat
       LEFT JOIN link_category_links cl ON cl.category_id = cat.id
       LEFT JOIN short_link_clicks c ON c.link_id = cl.link_id
      GROUP BY cat.id
      ORDER BY cat.name ASC`,
  );
  return result.rows;
}

export async function getCategoryById(id: number): Promise<LinkCategory | null> {
  const result = await pool.query<LinkCategory>("SELECT * FROM link_categories WHERE id = $1", [id]);
  return result.rows[0] ?? null;
}

export async function createCategory(name: string, actor: string | null): Promise<{ ok: true; category: LinkCategory } | { ok: false; error: string }> {
  const clean = normalizeCategoryName(name);
  if (!clean) return { ok: false, error: "Enter a category name." };
  const dupe = await pool.query("SELECT id FROM link_categories WHERE lower(name) = lower($1)", [clean]);
  if ((dupe.rowCount ?? 0) > 0) return { ok: false, error: `A category named "${clean}" already exists.` };
  const result = await pool.query<LinkCategory>(
    "INSERT INTO link_categories (name, created_by) VALUES ($1, $2) RETURNING *",
    [clean, actor],
  );
  return { ok: true, category: result.rows[0] };
}

export async function updateCategory(id: number, name: string): Promise<{ ok: true; category: LinkCategory } | { ok: false; error: string }> {
  const clean = normalizeCategoryName(name);
  if (!clean) return { ok: false, error: "Enter a category name." };
  const dupe = await pool.query("SELECT id FROM link_categories WHERE lower(name) = lower($1) AND id <> $2", [clean, id]);
  if ((dupe.rowCount ?? 0) > 0) return { ok: false, error: `A category named "${clean}" already exists.` };
  const result = await pool.query<LinkCategory>(
    "UPDATE link_categories SET name = $2, updated_at = now() WHERE id = $1 RETURNING *",
    [id, clean],
  );
  if (!result.rows[0]) return { ok: false, error: "Category not found." };
  return { ok: true, category: result.rows[0] };
}

export async function deleteCategory(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM link_categories WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function listLinksInCategory(categoryId: number): Promise<ShortLinkWithStats[]> {
  const result = await pool.query<ShortLinkWithStats>(
    `SELECT l.*,
            COALESCE(c.total_clicks, 0)::int AS total_clicks,
            COALESCE(c.clicks_28d, 0)::int AS clicks_28d,
            c.last_clicked_at,
            COALESCE(v.conversions, 0)::int AS conversions
       FROM link_category_links cl
       JOIN short_links l ON l.id = cl.link_id
       LEFT JOIN (
         SELECT link_id, count(*) AS total_clicks,
                count(*) FILTER (WHERE clicked_at >= now() - interval '28 days') AS clicks_28d,
                max(clicked_at) AS last_clicked_at
           FROM short_link_clicks GROUP BY link_id
       ) c ON c.link_id = l.id
       LEFT JOIN (
         SELECT link_id, count(*) AS conversions FROM short_link_conversions GROUP BY link_id
       ) v ON v.link_id = l.id
      WHERE cl.category_id = $1
      ORDER BY l.created_at DESC`,
    [categoryId],
  );
  return result.rows;
}

/** Every category every link currently belongs to, batched in one query so
 * the links list doesn't run one lookup per row. */
export async function getCategoriesForAllLinks(): Promise<Map<number, LinkCategoryRef[]>> {
  const result = await pool.query<{ link_id: number; id: number; name: string }>(
    `SELECT cl.link_id, cat.id, cat.name
       FROM link_category_links cl JOIN link_categories cat ON cat.id = cl.category_id
      ORDER BY cat.name ASC`,
  );
  const map = new Map<number, LinkCategoryRef[]>();
  for (const row of result.rows) {
    const list = map.get(row.link_id) ?? [];
    list.push({ id: row.id, name: row.name });
    map.set(row.link_id, list);
  }
  return map;
}

export async function getCategoriesForLink(linkId: number): Promise<LinkCategoryRef[]> {
  const result = await pool.query<LinkCategoryRef>(
    `SELECT cat.id, cat.name FROM link_category_links cl
       JOIN link_categories cat ON cat.id = cl.category_id
      WHERE cl.link_id = $1 ORDER BY cat.name ASC`,
    [linkId],
  );
  return result.rows;
}

/** Replaces a link's whole category set in one step -- this is what both
 * the create/edit form (set once at save time) and the list's quick "move
 * to category" action (read the current set, show it ticked, save back)
 * use. Silently drops any id that isn't a real category. */
export async function setLinkCategories(linkId: number, categoryIds: number[]): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM link_category_links WHERE link_id = $1", [linkId]);
    const unique = [...new Set(categoryIds)].filter((id) => Number.isInteger(id) && id > 0);
    if (unique.length > 0) {
      await client.query(
        `INSERT INTO link_category_links (link_id, category_id)
         SELECT $1, id FROM link_categories WHERE id = ANY($2::int[])`,
        [linkId, unique],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export type CategoryAnalytics = LinkAnalytics & { link_count: number };

/** Same shape as a single link's analytics, aggregated across every link
 * in the category -- clicks, country/source breakdown and conversions all
 * summed rather than scoped to one link_id. */
export async function getCategoryAnalytics(categoryId: number): Promise<CategoryAnalytics> {
  const linkIds = await pool.query<{ link_id: number }>(
    "SELECT link_id FROM link_category_links WHERE category_id = $1",
    [categoryId],
  );
  const ids = linkIds.rows.map((r) => r.link_id);
  if (ids.length === 0) {
    return { total_clicks: 0, clicks_28d: 0, by_country: [], by_source: [], by_day: [], conversions: [], link_count: 0 };
  }

  const [totals, byCountry, bySource, byDay, conversions] = await Promise.all([
    pool.query<{ total_clicks: string; clicks_28d: string }>(
      `SELECT count(*) AS total_clicks,
              count(*) FILTER (WHERE clicked_at >= now() - interval '28 days') AS clicks_28d
         FROM short_link_clicks WHERE link_id = ANY($1::bigint[])`,
      [ids],
    ),
    pool.query<{ country: string | null; clicks: string }>(
      `SELECT country, count(*) AS clicks FROM short_link_clicks
        WHERE link_id = ANY($1::bigint[]) AND clicked_at >= now() - interval '28 days'
        GROUP BY country ORDER BY clicks DESC LIMIT 50`,
      [ids],
    ),
    pool.query<{ source: string | null; clicks: string }>(
      `SELECT source, count(*) AS clicks FROM short_link_clicks
        WHERE link_id = ANY($1::bigint[]) AND clicked_at >= now() - interval '28 days'
        GROUP BY source ORDER BY clicks DESC LIMIT 50`,
      [ids],
    ),
    pool.query<{ day: string; clicks: string }>(
      `SELECT to_char(date_trunc('day', clicked_at), 'YYYY-MM-DD') AS day, count(*) AS clicks
         FROM short_link_clicks
        WHERE link_id = ANY($1::bigint[]) AND clicked_at >= now() - interval '28 days'
        GROUP BY 1 ORDER BY 1`,
      [ids],
    ),
    pool.query<{ id: number; amount: string | null; currency: string; note: string; occurred_at: string; created_by: string | null }>(
      `SELECT id, amount, currency, note, occurred_at, created_by
         FROM short_link_conversions WHERE link_id = ANY($1::bigint[]) ORDER BY occurred_at DESC`,
      [ids],
    ),
  ]);

  return {
    total_clicks: Number(totals.rows[0]?.total_clicks ?? 0),
    clicks_28d: Number(totals.rows[0]?.clicks_28d ?? 0),
    by_country: byCountry.rows.map((r) => ({ code: r.country || "", country: countryName(r.country) || "Unknown", clicks: Number(r.clicks) })),
    by_source: bySource.rows.map((r) => ({ source: r.source || "Direct", clicks: Number(r.clicks) })),
    by_day: byDay.rows.map((r) => ({ day: r.day, clicks: Number(r.clicks) })),
    conversions: conversions.rows,
    link_count: ids.length,
  };
}

/** Re-exported so API routes that need both links and categories don't
 * need two import lines. */
export type { LinkAnalytics };
