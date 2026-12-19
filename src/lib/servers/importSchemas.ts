import { z } from "zod";
import { pricingSchema, publicUrlSchema } from "@/lib/servers/schemas";

const https = publicUrlSchema.refine((v) => !!v, "Enter a public HTTPS URL.").transform((v) => v!);
const path = z.string().trim().max(160).regex(/^$|^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/, "Use a dot-separated field path.")
  .refine((v) => !v.split(".").some((k) => ["__proto__", "prototype", "constructor"].includes(k)), "Reserved field path.");
export const mappedConfigSchema = z.object({
  items_path: path.default(""), id_path: path.default("id"), amount_path: path.default("price"),
  currency_path: path.default(""), currency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  billing_unit: z.enum(["hour", "month"]).default("month"), price_scope: z.enum(["instance", "gpu"]).default("instance"),
  complete_path: path.default(""), single_page: z.boolean().default(false),
}).strict().refine((v) => !!v.id_path && !!v.amount_path && (!!v.complete_path || v.single_page), "Confirm a complete single-page feed or provide a completeness flag path.");

export const sourceSchema = z.object({
  provider_id: z.number().int().min(1).max(2147483647), name: z.string().trim().min(1).max(200),
  adapter: z.enum(["normalized_json", "mapped_json"]), endpoint_url: https, pricing_url: https,
  credential_env: z.string().trim().max(120).regex(/^$|^SERVER_PRICING_[A-Z0-9_]+$/, "Use a SERVER_PRICING_ environment variable reference, never a key value."),
  auth_header: z.enum(["bearer", "x-api-key"]),
  adapter_config: z.record(z.string(), z.unknown()),
  enabled: z.boolean(), auto_apply: z.boolean(), notify_email: z.boolean(),
  interval_minutes: z.number().int().min(5).max(10080), fresh_minutes: z.number().int().min(10).max(20160),
  expiry_minutes: z.number().int().min(11).max(43200), max_change_percent: z.number().int().min(0).max(50),
}).strict().superRefine((v, ctx) => {
  if (v.fresh_minutes < v.interval_minutes + 5 || v.expiry_minutes <= v.fresh_minutes) ctx.addIssue({ code: "custom", message: "Freshness must cover the polling interval plus 5 minutes; expiry must be later than freshness." });
  const url = new URL(v.endpoint_url);
  if (url.port && url.port !== "443") ctx.addIssue({ code: "custom", path: ["endpoint_url"], message: "Use the standard HTTPS port." });
  if (url.hash || [...url.searchParams.keys()].some((key) => /token|secret|password|signature|api.?key|authorization/i.test(key))) ctx.addIssue({ code: "custom", path: ["endpoint_url"], message: "Do not put credentials or fragments in the endpoint URL. Use a credential environment reference." });
  if (v.adapter === "mapped_json") {
    const config = mappedConfigSchema.safeParse(v.adapter_config);
    if (!config.success) for (const issue of config.error.issues) ctx.addIssue({ code: "custom", path: ["adapter_config", ...issue.path], message: issue.message });
  } else if (Object.keys(v.adapter_config).length) ctx.addIssue({ code: "custom", path: ["adapter_config"], message: "Normalized JSON does not need field mappings." });
});
export type PriceSourceInput = z.infer<typeof sourceSchema>;
export type PriceSource = PriceSourceInput & { id: number; version: number; last_success_at: string | null; next_run_at: string; failure_count: number; alert_generation: number; created_at: string; updated_at: string };

export const linkSchema = z.object({ source_id: z.number().int().positive(), external_id: z.string().trim().min(1).max(200), offer_id: z.number().int().positive(), enabled: z.boolean(), auto_update: z.boolean() }).strict();
export const identitySchema = z.object({
  category: z.enum(["vps", "gpu"]), vcpu: z.number().int().positive(), ram_gb: z.number().positive(), storage_gb: z.number().positive(),
  gpu_model: z.string().nullable(), gpu_count: z.number().int().positive().nullable(), vram_gb: z.number().positive().nullable(),
  region: z.string().min(1).max(160), country_code: z.string().regex(/^[A-Z]{2}$/).nullable(), rental_type: z.enum(["on_demand", "interruptible"]),
  storage_type: z.enum(["unknown", "ssd", "nvme", "hdd"]), architecture: z.enum(["unknown", "x86_64", "arm64"]),
  cpu_allocation: z.enum(["unknown", "shared", "dedicated"]), management: z.enum(["unknown", "managed", "self_managed"]),
}).strict();
export const feedItemSchema = z.object({
  external_id: z.string().trim().min(1).max(200), pricing: pricingSchema,
  observed_at: z.string().datetime({ offset: true }).optional(),
  identity: identitySchema.optional(),
  availability: z.enum(["unknown", "available", "unavailable"]).default("unknown"),
}).strict();
export const snapshotSchema = z.object({ schema_version: z.literal(1), complete: z.literal(true), items: z.array(feedItemSchema).min(1).max(1000) }).strict()
  .refine((v) => new Set(v.items.map((i) => i.external_id)).size === v.items.length, "Duplicate external offer IDs.");
export type FeedItem = z.infer<typeof feedItemSchema>;
export type ImportCandidate = {
  id: string; source_id: number; run_id: string; source_version: number; external_id: string; offer_id: number | null; base_version: number | null;
  kind: "price" | "missing"; payload: FeedItem | null; before_pricing: FeedItem["pricing"] | null; reasons: string[];
  status: string; fetched_at: string; source_name: string; offer_name: string | null; provider_id: number; preview: boolean;
};

export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`).join(",")}}`;
  return JSON.stringify(value);
}
