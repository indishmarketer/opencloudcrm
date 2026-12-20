import { z } from "zod";
import type { Pricing } from "@/lib/servers/schemas";

const nonnegative = (max: number) => z.number().finite().min(0).max(max).multipleOf(0.001);
export const finderSchema = z.object({
  category: z.enum(["all", "vps", "gpu"]).default("all"),
  q: z.string().trim().max(200).default(""),
  currency: z.string().regex(/^$|^[A-Z]{3}$/).default(""),
  budget: z.string().regex(/^$|^\d{1,9}(\.\d{1,6})?$/).default(""),
  budgetBasis: z.enum(["month", "hour"]).default("month"),
  hours: z.number().int().min(1).max(744).default(730),
  extraStorageGb: nonnegative(100000).default(0),
  transferGb: nonnegative(1000000).default(0),
  ipv4: z.boolean().default(false), backups: z.boolean().default(false),
  provider: z.string().max(200).default(""), region: z.string().max(160).default(""),
  minCpu: z.number().int().min(0).max(100000).default(0),
  minRam: nonnegative(1000000).default(0), minStorage: nonnegative(1000000).default(0),
  minVram: nonnegative(1000000).default(0), minGpuCount: z.number().int().min(0).max(10000).default(0),
  gpuModel: z.string().max(160).default(""),
  management: z.enum(["any", "managed", "self_managed"]).default("any"),
  architecture: z.enum(["any", "x86_64", "arm64"]).default("any"),
  storageType: z.enum(["any", "nvme", "ssd", "hdd"]).default("any"),
  cpuAllocation: z.enum(["any", "shared", "dedicated"]).default("any"),
  allowInterruptible: z.boolean().default(false), availableOnly: z.boolean().default(false),
  includeStale: z.boolean().default(false),
  sort: z.enum(["match", "cost", "recent"]).default("match"),
  page: z.number().int().min(1).max(10000).default(1),
}).strict().superRefine((value, ctx) => {
  if (value.budget && !value.currency) ctx.addIssue({ code: "custom", path: ["currency"], message: "Choose a currency before applying a budget." });
});
export type FinderFilters = z.infer<typeof finderSchema>;
export const defaultFilters = (category: FinderFilters["category"] = "all"): FinderFilters => finderSchema.parse({ category });
export const compareSchema = z.object({ ids: z.array(z.number().int().min(1).max(2147483647)).min(1).max(4), filters: finderSchema }).strict();

export type PublicOffer = {
  id: number; name: string; region: string; country_code: string | null;
  rental_type: "on_demand" | "interruptible"; availability: "unknown" | "available" | "unavailable";
  availability_checked_at: string | null; verified_at: string; observation_id: string;
  source_url: string; pricing: Pricing;
  fresh_until?: string | null; expires_at?: string | null; origin?: "manual" | "import";
  provider: { name: string; slug: string; description: string };
  plan: {
    name: string; slug: string; category: "vps" | "gpu"; description: string;
    vcpu: number | null; ram_gb: number | null; storage_gb: number | null;
    storage_type: string; architecture: string; cpu_allocation: string; management: string;
    gpu_model: string | null; gpu_count: number | null; vram_gb: number | null;
    search_keywords?: string[];
  };
};
export type Estimate = {
  monthly: string | null; recurring: string | null; upfront: string | null;
  hourlyCompute: string | null; currency: string; complete: boolean;
  items: { label: string; amount: string }[]; warnings: string[]; assumptions: string[];
};
export type Match = { offer: PublicOffer; estimate: Estimate; reasons: string[]; cautions: string[]; freshness: "fresh" | "stale"; availability: PublicOffer["availability"] };
export type Facets = { providers: { value: string; label: string }[]; regions: string[]; currencies: string[]; gpuModels: string[] };
export type FinderResponse = {
  results: Match[]; total: number; page: number; pageSize: number; facets: Facets;
  excluded: { reason: string; count: number }[]; generatedAt: string; availableCount: number;
};
export const emptyResponse = (): FinderResponse => ({ results: [], total: 0, page: 1, pageSize: 25, facets: { providers: [], regions: [], currencies: [], gpuModels: [] }, excluded: [], generatedAt: new Date().toISOString(), availableCount: 0 });

export const WORKLOADS = [
  { id: "web-app", title: "A website or app", description: "A starting point for a small web app or API.", category: "vps" as const, minCpu: 2, minRam: 4, minStorage: 40 },
  { id: "automation", title: "n8n & automations", description: "A starting point for light automation. Execution volume and databases change requirements.", category: "vps" as const, minCpu: 2, minRam: 4, minStorage: 40 },
  { id: "development", title: "A development server", description: "A flexible environment for trying and deploying projects.", category: "vps" as const, minCpu: 2, minRam: 2, minStorage: 30 },
  { id: "inference", title: "Run an AI model", description: "GPU rentals for inference. Set VRAM from your model and runtime requirements.", category: "gpu" as const, minCpu: 0, minRam: 0, minStorage: 0 },
  { id: "images", title: "Image generation", description: "Compare GPU hardware for your chosen model. Templates and compatibility need checking.", category: "gpu" as const, minCpu: 0, minRam: 0, minStorage: 0 },
  { id: "gpu-lab", title: "GPU experiments", description: "Find compute for a few hours or an ongoing project.", category: "gpu" as const, minCpu: 0, minRam: 0, minStorage: 0 },
];

export function encodeFinderState(filters: FinderFilters, ids: number[] = []): string {
  return `#${encodeURIComponent(JSON.stringify({ v: 1, filters, ids }))}`;
}
export function decodeFinderState(hash: string): { filters: FinderFilters; ids: number[] } | null {
  if (!hash) return null;
  if (hash.length > 12000) throw new Error("This shared search is too large.");
  const state = z.object({ v: z.literal(1), filters: finderSchema, ids: z.array(z.number().int().min(1).max(2147483647)).max(4) }).strict().parse(JSON.parse(decodeURIComponent(hash.replace(/^#/, ""))));
  return { filters: state.filters, ids: [...new Set(state.ids)] };
}
