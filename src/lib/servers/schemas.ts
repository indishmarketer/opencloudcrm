import { z } from "zod";

export const STATUSES = ["draft", "published", "archived"] as const;
export const ENTITIES = ["providers", "plans", "offers"] as const;
export type ServerEntity = typeof ENTITIES[number];

export function serverSlug(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const text = (max: number) => z.string().trim().max(max);
const name = text(200).min(1, "Enter a name.");
const slug = text(200).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and single hyphens for the slug.");
const status = z.enum(STATUSES);
const nullable = <T extends z.ZodType>(schema: T) => z.preprocess((v) => v === undefined || (typeof v === "string" && !v.trim()) ? null : v, schema.nullable());
const numberInput = (schema: z.ZodNumber) => z.union([z.number(), z.string().trim().min(1)]).pipe(z.coerce.number()).pipe(schema);
const positive = nullable(numberInput(z.number().finite().positive().max(1000000).multipleOf(0.001)));
const integer = nullable(numberInput(z.number().int().min(1).max(100000)));
// Strings preserve all six decimal places without floating-point money conversion.
export const moneySchema = nullable(z.string().trim().regex(/^\d{1,12}(\.\d{1,6})?$/, "Enter a nonnegative amount with at most 6 decimal places."));

export const publicUrlSchema = nullable(text(2000).superRefine((value, ctx) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || !host.includes(".") ||
        host.endsWith(".local") || host.endsWith(".localhost") || host.endsWith(".internal") ||
        /^[\d.]+$/.test(host) || host.includes(":")) throw new Error();
  } catch {
    ctx.addIssue({ code: "custom", message: "Enter a public HTTPS URL without credentials." });
  }
}));

export const providerSchema = z.object({
  name, slug, url: publicUrlSchema, reference_url: publicUrlSchema.default(null), logo_url: publicUrlSchema.default(null),
  affiliate_approved: z.boolean(), description: text(20000), status,
}).strict().superRefine((value, ctx) => {
  if (value.status === "published" && (!value.affiliate_approved || !value.url)) {
    ctx.addIssue({ code: "custom", path: ["status"], message: "Publishing requires your destination URL and an approved affiliate relationship. Save as draft until ready." });
  }
});

export const planSchema = z.object({
  provider_id: numberInput(z.number().int().min(1).max(2147483647)), name, slug,
  search_keywords: z.preprocess((value) => typeof value === "string" ? value.split(/[,\n]/).map((word) => word.trim()).filter(Boolean) : value, z.array(text(80).min(1)).max(30).default([])),
  category: z.enum(["vps", "gpu"]), description: text(20000),
  vcpu: integer, ram_gb: positive, storage_gb: positive,
  storage_type: z.enum(["unknown", "ssd", "nvme", "hdd"]),
  architecture: z.enum(["unknown", "x86_64", "arm64"]),
  cpu_allocation: z.enum(["unknown", "shared", "dedicated"]),
  management: z.enum(["unknown", "self_managed", "managed"]),
  gpu_model: nullable(text(160).min(1)), gpu_count: nullable(numberInput(z.number().int().min(1).max(10000))), vram_gb: positive, status,
}).strict().superRefine((value, ctx) => {
  if (value.category === "vps" && (value.gpu_model !== null || value.gpu_count !== null || value.vram_gb !== null)) {
    ctx.addIssue({ code: "custom", path: ["category"], message: "VPS plans cannot include GPU specifications. Clear those fields or select GPU." });
  }
  if (value.status === "published") {
    for (const key of ["vcpu", "ram_gb", "storage_gb"] as const) {
      if (value[key] === null) ctx.addIssue({ code: "custom", path: [key], message: "Required before publishing." });
    }
    if (value.category === "gpu") for (const key of ["gpu_model", "gpu_count", "vram_gb"] as const) {
      if (value[key] === null) ctx.addIssue({ code: "custom", path: [key], message: "Required for a published GPU plan." });
    }
  }
});

export const pricingSchema = z.object({
  schema_version: z.literal(1),
  currency: text(3).regex(/^[A-Z]{3}$/, "Use a three-letter currency such as USD, EUR, or INR."),
  amount: moneySchema,
  billing_unit: z.enum(["hour", "month"]),
  price_scope: z.enum(["instance", "gpu"]),
  renewal_amount: moneySchema,
  upfront_amount: moneySchema,
  commitment_months: nullable(numberInput(z.number().int().min(1).max(120))),
  monthly_cap: moneySchema,
  setup_fee: moneySchema,
  storage_gb_month: moneySchema,
  transfer_gb: moneySchema,
  ipv4_month: moneySchema,
  backup_month: moneySchema,
  included_transfer_gb: nullable(numberInput(z.number().finite().nonnegative().max(100000000))),
  tax_basis: z.enum(["unknown", "excluded", "included"]),
  completeness: z.enum(["partial", "complete"]),
  notes: text(10000),
}).strict().superRefine((value, ctx) => {
  if (value.billing_unit === "month" && value.monthly_cap !== null) ctx.addIssue({ code: "custom", path: ["monthly_cap"], message: "A monthly cap applies to hourly billing only." });
  if (value.completeness === "complete" && value.amount === null) ctx.addIssue({ code: "custom", path: ["amount"], message: "A complete price needs a base amount." });
  if (value.completeness === "complete") {
    for (const key of ["setup_fee", "storage_gb_month", "transfer_gb", "ipv4_month", "backup_month"] as const) {
      if (value[key] === null) ctx.addIssue({ code: "custom", path: [key], message: "Record this charge, using 0 if confirmed free, or mark billing information Partial." });
    }
    if (value.tax_basis === "unknown") ctx.addIssue({ code: "custom", path: ["tax_basis"], message: "Confirm the tax basis or mark billing information Partial." });
    if (value.commitment_months !== null && (value.upfront_amount === null || value.renewal_amount === null)) ctx.addIssue({ code: "custom", path: ["commitment_months"], message: "Complete committed pricing needs both upfront and renewal amounts." });
  }
});

export const offerSchema = z.object({
  plan_id: numberInput(z.number().int().min(1).max(2147483647)), name, region: text(160).min(1, "Enter a region, or state that it is unknown."),
  country_code: nullable(text(2).regex(/^[A-Z]{2}$/, "Use a two-letter country code.")),
  rental_type: z.enum(["on_demand", "interruptible"]),
  availability: z.enum(["unknown", "available", "unavailable"]),
  status, pricing: pricingSchema,
  source_url: publicUrlSchema, source_note: text(10000),
  verify_now: z.boolean(), verification_note: text(2000),
}).strict().superRefine((value, ctx) => {
  if (value.verify_now && (!value.source_url || !value.verification_note || value.pricing.amount === null)) {
    ctx.addIssue({ code: "custom", path: ["verification_note"], message: "To verify a price, enter a base amount, source URL, and a note explaining what you checked." });
  }
});

export const entitySchemas = { providers: providerSchema, plans: planSchema, offers: offerSchema };
export type ProviderInput = z.infer<typeof providerSchema>;
export type PlanInput = z.infer<typeof planSchema>;
export type OfferInput = z.infer<typeof offerSchema>;
export type Pricing = z.infer<typeof pricingSchema>;
export type Provider = ProviderInput & { id: number; version: number; plan_count: number };
export type Plan = PlanInput & { id: number; version: number; provider_name: string; offer_count: number };
export type Offer = Omit<OfferInput, "verify_now" | "verification_note"> & {
  id: number; version: number; plan_name: string; provider_name: string; category: "vps" | "gpu";
  verified_at: string | null; verified_by: string | null; verification_note: string;
  availability_checked_at: string | null;
  fresh_until?: string | null; expires_at?: string | null; origin?: "manual" | "import";
};
export type Catalog = { providers: Provider[]; plans: Plan[]; offers: Offer[] };

export function priceFreshness(verifiedAt: string | null, now = Date.now(), policy?: { fresh_until?: string | null; expires_at?: string | null }): "unverified" | "fresh" | "stale" | "expired" {
  if (!verifiedAt || !Number.isFinite(Date.parse(verifiedAt))) return "unverified";
  const age = now - Date.parse(verifiedAt);
  if (age < 0) return "unverified";
  if (policy?.fresh_until || policy?.expires_at) {
    const fresh = Date.parse(policy.fresh_until ?? "");
    const expires = Date.parse(policy.expires_at ?? "");
    if (!Number.isFinite(fresh) || !Number.isFinite(expires) || fresh <= Date.parse(verifiedAt) || expires <= fresh) return "unverified";
    return now <= fresh ? "fresh" : now <= expires ? "stale" : "expired";
  }
  return age <= 7 * 86400000 ? "fresh" : age <= 14 * 86400000 ? "stale" : "expired";
}
