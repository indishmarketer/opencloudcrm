import { z } from "zod";
const id = z.number().int().positive();
const data = z.preprocess((value) => { if (typeof value !== "string") return value; try { return JSON.parse(value); } catch { return value; } }, z.record(z.string(), z.unknown())).describe("An object or JSON string. Call server_catalog_schema for writable fields and publication requirements.");

/** Shared definitions for remote HTTP and local stdio MCP transports.
 * @param {(operation: string, args: Record<string, unknown>) => Promise<unknown>} call
 * @returns {{name: string, description: string, inputSchema: Record<string, import("zod").ZodTypeAny>, handler: (args: Record<string, unknown>) => Promise<unknown>}[]}
 */
export function createServerMcpTools(call) {
  const save = (entity, singular) => ({ name: `save_server_${singular}`, description: `Create or update a server ${singular}. Read server_catalog_schema first; send a full record in data. Omit id/version to create; pass both from list_server_catalog to update. Archive with status=archived. Providers use one destination URL. Changes preserve publication, owner permissions, concurrency checks, and audit history.`, inputSchema: { id: id.optional(), version: id.optional(), data }, handler: (args) => call("save", { ...args, entity }) });
  return [
    { name: "server_catalog_schema", description: "Get schemas for providers, plans, regional offers, pricing connections, mappings and page content. Includes publication rules and defaults. Requires servers:read.", inputSchema: {}, handler: () => call("schema", {}) },
    { name: "list_server_catalog", description: "List providers, plans and regional offers, including drafts, approval, prices, logos, search terms, IDs and current versions. Requires servers:read.", inputSchema: {}, handler: () => call("catalog", {}) },
    save("providers", "provider"), save("plans", "plan"), save("offers", "offer"),
    { name: "get_server_record_history", description: "Read catalog audit history and price observations for a record.", inputSchema: { entity: z.enum(["providers", "plans", "offers"]), id }, handler: (args) => call("history", args) },
    { name: "get_server_pricing_imports", description: "Read connections, mappings, scheduler heartbeat, recent runs, failures and review proposals. Credential values are never returned.", inputSchema: {}, handler: () => call("imports", {}) },
    { name: "save_server_pricing_connection", description: "Configure a provider JSON feed and schedule. Start paused and preview first. data uses the pricing_connection schema. Only owner-issued tokens may change connections. Reference secrets by SERVER_PRICING_ environment name; never send secret values.", inputSchema: { id: id.optional(), version: id.optional(), data }, handler: ({ id, version, data }) => call("command", { action: "save_source", id: id ?? null, version, data }) },
    { name: "save_server_offer_mapping", description: "Link an external provider ID to an existing regional offer. data uses offer_mapping schema. Manual price changes pause automatic updates; mapping changes supersede pending proposals. Only owner-issued tokens may configure mappings.", inputSchema: { data }, handler: (args) => call("command", { action: "save_mapping", data: args.data }) },
    { name: "queue_server_pricing_import", description: "Queue an import for the scheduler. preview=true inspects a paused source without changing prices. A regular import requires an enabled connection. Owner-issued tokens only.", inputSchema: { source_id: id, preview: z.boolean().default(true) }, handler: (args) => call("command", { action: "enqueue", ...args }) },
    { name: "review_server_price", description: "Approve or reject a pending pricing proposal with a required explanation. Preview proposals cannot be approved; outdated manual edits, mappings, or source versions cause a conflict.", inputSchema: { id: z.string().regex(/^[1-9]\d{0,17}$/), decision: z.enum(["approve", "reject"]), note: z.string().trim().min(1).max(2000) }, handler: (args) => call("command", { action: "review", ...args }) },
    { name: "get_server_finder_content", description: "Read the finder heading, description, FAQs, logo-strip visibility and current content version.", inputSchema: {}, handler: () => call("content", {}) },
    { name: "save_server_finder_content", description: "Update finder text, FAQs and provider-logo visibility. data uses finder_content schema; pass the current version. Does not enable search-engine indexing.", inputSchema: { version: z.number().int().nonnegative(), data }, handler: (args) => call("save_content", { version: args.version, content: args.data }) },
  ];
}
