import { pool } from "@/lib/db";
import { editorialSchema } from "@/lib/servers/editorial";
import { directoryQuerySchema, nativeDirectorySearch, productDocumentSchema, type DirectoryProduct, type DirectoryQuery } from "@/lib/servers/directorySearch";
import type { ProductCategory } from "@/lib/servers/editorial";

export type DirectoryProvider={id:number;name:string;slug:string;summary:string;logo_url:string|null;categories:ProductCategory[];product_count:number;
  starting_price:{amount:string;currency:string;period:"month"|"hour"}|null;management_summary:string|null;latest_verified_at?:string|null;
  regions?:string[];control_panel?:string|null;root_access?:string|null};
function managementSummary(values:string[]):string|null {
  const distinct=[...new Set(values.filter((v)=>v&&v!=='unknown'))];
  if(!distinct.length) return null;
  if(distinct.length>1) return 'Managed & Unmanaged';
  return distinct[0]==='self_managed' ? 'Unmanaged / Self-managed' : 'Managed';
}
export async function directoryProviders():Promise<DirectoryProvider[]> {
  const result=await pool.query(`SELECT v.id,v.name,v.slug,v.logo_url,
    left(coalesce(nullif(v.content->>'summary',''),v.description),240) AS summary,
    coalesce(v.content->'regions','[]'::jsonb) AS provider_regions,
    coalesce(array_agg(DISTINCT p.category) FILTER (WHERE p.id IS NOT NULL),'{}') AS categories,
    count(p.id)::int AS product_count,
    (array_agg(p.content->'manual_price'->>'amount' ORDER BY (p.content->'manual_price'->>'amount')::numeric ASC) FILTER (WHERE p.content->'manual_price'->>'amount' IS NOT NULL))[1] AS starting_amount,
    (array_agg(p.content->'manual_price'->>'currency' ORDER BY (p.content->'manual_price'->>'amount')::numeric ASC) FILTER (WHERE p.content->'manual_price'->>'amount' IS NOT NULL))[1] AS starting_currency,
    (array_agg(p.content->'manual_price'->>'period' ORDER BY (p.content->'manual_price'->>'amount')::numeric ASC) FILTER (WHERE p.content->'manual_price'->>'amount' IS NOT NULL))[1] AS starting_period,
    max(p.content->'manual_price'->>'checked_at') FILTER (WHERE p.content->'manual_price'->>'checked_at' IS NOT NULL) AS latest_verified_at,
    coalesce(array_agg(p.management) FILTER (WHERE p.id IS NOT NULL),'{}') AS managements
    FROM server_providers v LEFT JOIN server_plans p ON p.provider_id=v.id AND p.status='published'
    WHERE v.status='published' AND v.affiliate_approved AND v.affiliate_url IS NOT NULL
    GROUP BY v.id ORDER BY v.name,v.id LIMIT 1000`);
  return result.rows.map((row)=>({
    id: row.id,
    name: row.name,
    slug: row.slug,
    logo_url: row.logo_url,
    summary: row.summary,
    categories: row.categories,
    product_count: row.product_count,
    starting_price: row.starting_amount ? {amount:row.starting_amount,currency:row.starting_currency,period:row.starting_period} : null,
    management_summary: managementSummary(row.managements??[]),
    latest_verified_at: row.latest_verified_at ?? null,
    regions: Array.isArray(row.provider_regions) ? row.provider_regions : [],
  }));
}

export async function directorySnapshot(): Promise<{ products: DirectoryProduct[]; version: string }> {
  const result = await pool.query(`SELECT d.document || jsonb_build_object('facts',coalesce(p.content->'facts','[]'::jsonb),'best_for',coalesce(p.content->'best_for','[]'::jsonb)) AS document, x.version::text AS catalog_version FROM server_directory_version x
    LEFT JOIN (server_directory_documents d JOIN server_plans p ON p.id=d.plan_id JOIN server_providers v ON v.id=p.provider_id)
    ON p.status='published' AND v.status='published' AND v.affiliate_approved AND v.affiliate_url IS NOT NULL
    WHERE x.id=1 ORDER BY d.plan_id LIMIT 2000`);
  return { products: result.rows.flatMap((row) => { const p=productDocumentSchema.safeParse(row.document); return p.success ? [p.data] : []; }), version: result.rows[0]?.catalog_version ?? "0" };
}
export async function searchDirectory(query: DirectoryQuery) {
  const snapshot = await directorySnapshot();
  return nativeDirectorySearch(snapshot.products, directoryQuerySchema.parse(query), snapshot.version);
}
export async function directoryProvider(slug: string) {
  const row = (await pool.query(`SELECT id,name,slug,description,logo_url,content FROM server_providers WHERE slug=$1 AND status='published' AND affiliate_approved AND affiliate_url IS NOT NULL`,[slug])).rows[0];
  return row ? { ...row, content: editorialSchema.parse(row.content) } : null;
}
export async function directoryProduct(provider: string, slug: string) {
  const row = (await pool.query(`SELECT p.*,p.ram_gb::float8 AS ram_gb,p.storage_gb::float8 AS storage_gb,p.vram_gb::float8 AS vram_gb,v.name AS provider_name,v.slug AS provider_slug FROM server_plans p JOIN server_providers v ON v.id=p.provider_id WHERE p.slug=$1 AND v.slug=$2 AND p.status='published' AND v.status='published' AND v.affiliate_approved AND v.affiliate_url IS NOT NULL`,[slug,provider])).rows[0];
  return row ? { ...row, content: editorialSchema.parse(row.content) } : null;
}
export async function directoryDestination(id: number) {
  return (await pool.query(`SELECT coalesce(p.url,v.affiliate_url) AS url FROM server_plans p JOIN server_providers v ON v.id=p.provider_id WHERE p.id=$1 AND p.status='published' AND v.status='published' AND v.affiliate_approved AND v.affiliate_url IS NOT NULL`,[id])).rows[0]?.url ?? null;
}
export async function directoryProviderDestination(id: number) {
  return (await pool.query(`SELECT affiliate_url AS url FROM server_providers WHERE id=$1 AND status='published' AND affiliate_approved AND affiliate_url IS NOT NULL`,[id])).rows[0]?.url ?? null;
}
