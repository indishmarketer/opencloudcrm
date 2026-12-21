import { pool } from "@/lib/db";
import { cache } from "react";
import { pricingSchema, publicUrlSchema } from "@/lib/servers/schemas";
import { buildMatch, searchOffers } from "@/lib/servers/matching";
import type { FinderFilters, PublicOffer } from "@/lib/servers/finder";

export class ServerCatalogUnavailable extends Error {}

// This projection intentionally excludes affiliate destinations, administrator
// identities, audit data, source notes, and all unpublished parent records.
export async function getPublicOffers(ids?: number[]): Promise<PublicOffer[]> {
  try {
    const rows = await pool.query(`SELECT o.id, o.name, o.region, o.country_code, o.rental_type,
      o.availability, o.availability_checked_at, b.verified_at, b.id::text AS observation_id, b.source_url, b.pricing,
      to_jsonb(b)->>'fresh_until' AS fresh_until, to_jsonb(b)->>'expires_at' AS expires_at, coalesce(to_jsonb(b)->>'origin', 'manual') AS origin,
      jsonb_build_object('name', v.name, 'slug', v.slug, 'description', v.description) AS provider,
      jsonb_build_object('name', p.name, 'slug', p.slug, 'category', p.category, 'description', p.description,
        'vcpu', p.vcpu, 'ram_gb', p.ram_gb, 'storage_gb', p.storage_gb, 'storage_type', p.storage_type,
        'architecture', p.architecture, 'cpu_allocation', p.cpu_allocation, 'management', p.management,
        'gpu_model', p.gpu_model, 'gpu_count', p.gpu_count, 'vram_gb', p.vram_gb,
        'search_keywords', coalesce(to_jsonb(p)->'search_keywords','[]'::jsonb)) AS plan
      FROM server_offers o JOIN server_plans p ON p.id = o.plan_id
      JOIN server_providers v ON v.id = p.provider_id
      JOIN server_price_observations b ON b.id = o.current_price_id AND b.offer_id = o.id
      WHERE o.status = 'published' AND p.status = 'published' AND v.status = 'published'
        AND v.affiliate_approved = true AND v.affiliate_url IS NOT NULL
        AND coalesce((to_jsonb(b)->>'expires_at')::timestamptz, b.verified_at + interval '14 days') >= now() AND b.verified_at <= now()
        AND b.source_url IS NOT NULL AND o.availability <> 'unavailable'
        ${ids ? "AND o.id = ANY($1::int[])" : ""}
      ORDER BY o.id`, ids ? [ids] : []);
    return rows.rows.flatMap((row) => {
      const pricing = pricingSchema.safeParse(row.pricing);
      const source = publicUrlSchema.safeParse(row.source_url);
      if (!pricing.success || pricing.data.amount === null || !source.success || !source.data) return [];
      return [{ ...row, pricing: pricing.data, source_url: source.data,
        verified_at: new Date(row.verified_at).toISOString(),
        availability_checked_at: row.availability_checked_at ? new Date(row.availability_checked_at).toISOString() : null } as PublicOffer];
    });
  } catch (error) { console.error("Public server catalog unavailable", error); throw new ServerCatalogUnavailable("The server catalog is temporarily unavailable."); }
}

export async function findPublicServers(filters: FinderFilters) {
  return searchOffers(await getPublicOffers(), filters);
}

export async function comparePublicServers(ids: number[], filters: FinderFilters) {
  const unique = [...new Set(ids)];
  const offers = await getPublicOffers(unique);
  const now = Date.now();
  const results = unique.flatMap((id) => {
    const offer = offers.find((o) => o.id === id);
    const match = offer ? buildMatch(offer, { ...filters, includeStale: true }, now) : null;
    return match ? [{ ...match, reasons: ["Calculated using the same usage assumptions"] }] : [];
  });
  return { results, missing: unique.filter((id) => !results.some((m) => m.offer.id === id)), generatedAt: new Date(now).toISOString() };
}

export async function getAffiliateDestination(id: number): Promise<string | null> {
  // Recheck publication and price eligibility at click time. No user-supplied URL
  // or query parameters are ever forwarded to the destination.
  const result = await pool.query(`SELECT coalesce(p.url,v.affiliate_url) AS affiliate_url, b.pricing, b.source_url FROM server_providers v
    JOIN server_plans p ON p.provider_id = v.id JOIN server_offers o ON o.plan_id = p.id
    JOIN server_price_observations b ON b.id = o.current_price_id AND b.offer_id = o.id
    WHERE o.id = $1 AND o.status = 'published' AND p.status = 'published' AND v.status = 'published'
      AND v.affiliate_approved = true AND o.availability <> 'unavailable'
      AND coalesce((to_jsonb(b)->>'expires_at')::timestamptz, b.verified_at + interval '14 days') >= now() AND b.verified_at <= now()`, [id]);
  const record = result.rows[0];
  if (!record || !pricingSchema.safeParse(record.pricing).success || record.pricing.amount === null || !publicUrlSchema.safeParse(record.source_url).success || !record.source_url) return null;
  const url = publicUrlSchema.safeParse(record.affiliate_url);
  return url.success ? url.data : null;
}

export const getPublicProvider = cache(async (slug: string): Promise<{ name: string; slug: string; description: string } | null> => {
  const result = await pool.query(`SELECT name, slug, description FROM server_providers
    WHERE slug = $1 AND status = 'published' AND affiliate_approved = true AND affiliate_url IS NOT NULL`, [slug]);
  return result.rows[0] ?? null;
});

export const getPublicPlan = cache(async (providerSlug: string, planSlug: string) => {
  const result = await pool.query(`SELECT p.name, p.slug, p.description, p.category, p.vcpu,
      p.ram_gb::float8 AS ram_gb, p.storage_gb::float8 AS storage_gb, p.storage_type, p.architecture,
      p.cpu_allocation, p.management, p.gpu_model, p.gpu_count, p.vram_gb::float8 AS vram_gb,
      v.name AS provider_name, v.slug AS provider_slug
    FROM server_plans p JOIN server_providers v ON v.id = p.provider_id
    WHERE p.slug = $1 AND v.slug = $2 AND p.status = 'published' AND v.status = 'published'
      AND v.affiliate_approved = true AND v.affiliate_url IS NOT NULL`, [planSlug, providerSlug]);
  return result.rows[0] ?? null;
});
