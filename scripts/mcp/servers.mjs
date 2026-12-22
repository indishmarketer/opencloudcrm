import { z } from "zod";
const id = z.number().int().positive();
const data = z.preprocess((value) => { if (typeof value !== "string") return value; try { return JSON.parse(value); } catch { return value; } }, z.record(z.string(), z.unknown())).describe("An object or JSON string. Call server_catalog_schema for writable fields and publication requirements.");

/** Shared definitions for remote HTTP and local stdio MCP transports.
 * @param {(operation: string, args: Record<string, unknown>) => Promise<unknown>} call
 * @returns {{name: string, description: string, inputSchema: Record<string, import("zod").ZodTypeAny>, handler: (args: Record<string, unknown>) => Promise<unknown>}[]}
 */
export function createServerMcpTools(call) {
  const save = (entity, singular) => ({ name: `save_server_${singular}`, description: `Create or update a server ${singular}. Read server_catalog_schema first; send a full record in data. Omit id/version to create; pass both from list_server_catalog to update. Archive with status=archived. Providers have one destination URL; a product url optionally overrides it with its full affiliate link. Product content.facts supplies additional comparison features. Changes preserve publication, owner permissions, concurrency checks, and audit history.`, inputSchema: { id: id.optional(), version: id.optional(), data }, handler: (args) => call("save", { ...args, entity }) });
  return [
    { name: "get_server_search_settings", description: "Read directory AI search configuration, current version and readiness flags. Keys are never returned.", inputSchema: {}, handler: () => call("search_settings", {}) },
    { name: "save_server_search_settings", description: "Owner only: update directory AI model selection, enabled state and daily call limits. Read get_server_search_settings first. Uses a full settings object in data and its current version. No paid fallback and no secret values accepted.", inputSchema: { version: z.number().int().nonnegative(), data }, handler: (args) => call("save_search_settings", {settings:args.data,version:args.version}) },
    { name: "preview_server_directory_search", description: "Test public product matching, names, categories, budgets and suggestions. Includes only published approved products; never calls AI or consumes model credits.", inputSchema: {q:z.string().max(200).default(""),category:z.enum(["all","vps","gpu","cloud"]).default("all"),page:z.number().int().positive().default(1)},handler:(args)=>call("search_preview",args) },
    { name: "fetch_server_provider_logo", description: "Find a provider logo using a reference website URL or direct PNG/JPEG/WEBP/GIF image URL, then download it into this site's media library. Returns the owned logo URL for review. Does not create or edit a provider: use save_server_provider with logo_url and reference_url after reviewing. The visitor destination url remains separate. Requires servers:write.", inputSchema: { reference_url: z.string().url(), name: z.string().trim().max(200).optional() }, handler: (args) => call("fetch_logo", args) },
    { name: "server_catalog_schema", description: "Get schemas for providers, products, manual pricing and page content. Includes publication rules and defaults. Requires servers:read.", inputSchema: {}, handler: () => call("schema", {}) },
    { name: "list_server_catalog", description: "List providers, plans and regional offers, including drafts, approval, prices, logos, search terms, IDs and current versions. Requires servers:read.", inputSchema: {}, handler: () => call("catalog", {}) },
    save("providers", "provider"), save("plans", "plan"),
    { name: "update_server_record", description: "Change only some fields of an existing provider or plan without resending the whole record. fields holds top-level changes (e.g. name, vcpu, status); content holds content changes that are merged into the current content (e.g. best_for, limitations, pros, cons, faqs, summary, rating, manual_price, facts). Lists you pass replace that list. Everything else, including prices' checked_at, is kept. Pass the current version from list_server_catalog.", inputSchema: { entity: z.enum(["providers", "plans"]), id, version: id, fields: data.optional(), content: data.optional() }, handler: async (args) => {
      const catalog = /** @type {Record<string, any[]>} */ (await call("catalog", {}));
      const record = (catalog[args.entity] ?? []).find((r) => r.id === args.id);
      if (!record) throw new Error(`No ${args.entity} record with id ${args.id}.`);
      const keys = args.entity === "plans"
        ? ["provider_id", "name", "slug", "url", "search_keywords", "category", "description", "content", "vcpu", "ram_gb", "storage_gb", "storage_type", "architecture", "cpu_allocation", "management", "gpu_model", "gpu_count", "vram_gb", "status"]
        : ["name", "slug", "url", "reference_url", "logo_url", "affiliate_approved", "description", "content", "status"];
      const contentKeys = ["facts", "summary", "article_html", "gallery", "faqs", "tags", "best_for", "limitations", "pros", "cons", "highlights", "regions", "manual_price", "rating"];
      const base = Object.fromEntries(keys.filter((k) => k in record).map((k) => [k, record[k]]));
      const merged = { ...(record.content ?? {}), ...(args.content ?? {}) };
      const content = Object.fromEntries(contentKeys.map((k) => [k, merged[k] ?? (["summary", "article_html"].includes(k) ? "" : ["manual_price", "rating"].includes(k) ? null : [])]));
      return call("save", { entity: args.entity, id: args.id, version: args.version, data: { ...base, ...(args.fields ?? {}), content } });
    } },
    { name: "get_server_record_history", description: "Read catalog audit history and price observations for a record.", inputSchema: { entity: z.enum(["providers", "plans", "offers"]), id }, handler: (args) => call("history", args) },
    { name: "get_server_finder_content", description: "Read the directory heading, description, information sections, FAQs and current content version.", inputSchema: {}, handler: () => call("content", {}) },
    { name: "save_server_finder_content", description: "Update directory text, information sections and FAQs. data uses finder_content schema; pass the current version. Does not enable search-engine indexing.", inputSchema: { version: z.number().int().nonnegative(), data }, handler: (args) => call("save_content", { version: args.version, content: args.data }) },
  ];
}
