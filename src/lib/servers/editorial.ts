import { z } from "zod";

const url = z.string().url().max(2000).refine((s) => { try { const u = new URL(s); return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") && !u.hostname.includes(":") && !/^[0-9.]+$/.test(u.hostname) && !/\.(local|localhost|internal)$/.test(u.hostname); } catch { return false; } }, "Use a public HTTPS URL.");
const amount = z.string().regex(/^\d{1,9}(\.\d{1,6})?$/).nullable();
export const manualPriceSchema = z.object({
  amount, currency: z.string().regex(/^[A-Z]{3}$/), period: z.enum(["month", "hour"]),
  renewal: amount, upfront: amount, commitment_months: z.number().int().min(1).max(120).nullable(),
  terms: z.string().max(4000), source_url: url.nullable(), checked_at: z.string().datetime().nullable(),
}).strict().superRefine((p, ctx) => {
  if (p.checked_at && (!p.source_url || p.amount === null)) ctx.addIssue({ code: "custom", message: "A checked price needs an amount and reference URL." });
  if (p.checked_at && Date.parse(p.checked_at)>Date.now()+60000) ctx.addIssue({code:"custom",message:"The checked date cannot be in the future."});
});
export const editorialSchema = z.object({
  facts: z.array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(500) }).strict()).max(20).default([]),
  summary: z.string().trim().max(400).default(""), article_html: z.string().max(80000).default(""),
  gallery: z.array(z.object({ url, alt: z.string().max(300) }).strict()).max(12).default([]),
  faqs: z.array(z.object({ question: z.string().trim().min(1).max(200), answer: z.string().trim().min(1).max(2000) }).strict()).max(12).default([]),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  best_for: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  limitations: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  pros: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  cons: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  highlights: z.array(z.object({ heading: z.string().trim().min(1).max(80), body: z.string().trim().min(1).max(300) }).strict()).max(6).default([]),
  regions: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  manual_price: manualPriceSchema.nullable().default(null),
  /** Our own editorial score (product only), never a stand-in for aggregated customer
   * reviews -- there's no review count alongside it for exactly that reason. */
  rating: z.number().min(1).max(5).multipleOf(0.1).nullable().default(null),
  sort_order: z.number().int().min(0).max(10000).optional(),
}).strict();
export type Editorial = z.infer<typeof editorialSchema>;
export const emptyEditorial = (): Editorial => editorialSchema.parse({});
export type ProductCategory = "vps" | "gpu" | "cloud";
export const CATEGORY_LABELS = { vps: "VPS", gpu: "GPU servers", cloud: "Cloud & Dedicated" };
