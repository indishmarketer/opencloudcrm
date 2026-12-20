import { z } from "zod";
export const searchSettingsSchema = z.object({
  enabled: z.boolean().default(false), gemini_model: z.string().regex(/^[a-zA-Z0-9._-]*$/).max(100).default(""),
  openrouter_model: z.string().max(160).refine((s) => !s || s === "openrouter/free" || /^[a-zA-Z0-9._/-]+:free$/.test(s), "Use openrouter/free or a pinned :free text model.").default(""),
  primary: z.enum(["gemini","openrouter"]).default("gemini"),
  daily_calls: z.number().int().min(1).max(1000).default(100), session_daily: z.number().int().min(1).max(100).default(15),
}).strict();
export type SearchSettings = z.infer<typeof searchSettingsSchema>;
