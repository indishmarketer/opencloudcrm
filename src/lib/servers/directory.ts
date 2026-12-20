import { pool } from "@/lib/db";
import { editorialSchema } from "@/lib/servers/editorial";
import { directoryQuerySchema, nativeDirectorySearch, productDocumentSchema, type DirectoryProduct, type DirectoryQuery } from "@/lib/servers/directorySearch";

export async function directorySnapshot(): Promise<{ products: DirectoryProduct[]; version: string }> {
  const result = await pool.query(`SELECT d.document, x.version::text AS catalog_version FROM server_directory_version x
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
  const row = (await pool.query(`SELECT p.*,v.name AS provider_name,v.slug AS provider_slug FROM server_plans p JOIN server_providers v ON v.id=p.provider_id WHERE p.slug=$1 AND v.slug=$2 AND p.status='published' AND v.status='published' AND v.affiliate_approved AND v.affiliate_url IS NOT NULL`,[slug,provider])).rows[0];
  return row ? { ...row, content: editorialSchema.parse(row.content) } : null;
}
export async function directoryDestination(id: number) {
  return (await pool.query(`SELECT v.affiliate_url AS url FROM server_plans p JOIN server_providers v ON v.id=p.provider_id WHERE p.id=$1 AND p.status='published' AND v.status='published' AND v.affiliate_approved AND v.affiliate_url IS NOT NULL`,[id])).rows[0]?.url ?? null;
}
