import { z } from "zod";
export const searchSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  primary: z.enum(["microsoft-decision","span-lite"]).default("microsoft-decision"),
  daily_calls: z.number().int().min(1).max(1000).default(100), session_daily: z.number().int().min(1).max(100).default(15),
}).strict();
export type SearchSettings = z.infer<typeof searchSettingsSchema>;
