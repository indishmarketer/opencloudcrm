import { z } from "zod";

export const serverContentSchema = z.object({
  hero_title: z.string().trim().min(1).max(120),
  hero_description: z.string().trim().min(1).max(400),
  show_provider_logos: z.boolean(),
  meta_title: z.string().trim().max(120).optional().default(""),
  meta_description: z.string().trim().max(300).optional().default(""),
  search_indexing: z.boolean().optional().default(true),
  sections: z.array(z.object({heading:z.string().trim().min(1).max(160),body:z.string().trim().min(1).max(6000)}).strict()).max(8).default([]),
  faqs: z.array(z.object({ question: z.string().trim().min(1).max(200), answer: z.string().trim().min(1).max(2000) }).strict()).max(12),
}).strict();
export type ServerFinderContent = z.infer<typeof serverContentSchema>;
export type ProviderLogo = { name: string; slug: string; logo_url: string };
export const DEFAULT_SERVER_CONTENT: ServerFinderContent = {
  hero_title: "Find the right server.",
  hero_description: "Explore VPS, GPU and cloud hosting for your next app, automation or AI project.",
  show_provider_logos: true,
  meta_title: "",
  meta_description: "",
  search_indexing: true,
  sections: [],
  faqs: [
    { question: "I’m new to servers. Where should I start?", answer: "Browse by category, or search for what you want to run, your budget, and the support you need — for example, \"VPS managed under $20/month\". Search understands plain requirements and shows matching plans directly." },
    { question: "What is the difference between a VPS and a GPU server?", answer: "A VPS gives you CPU, memory, and storage for websites, apps, databases, and automations. A GPU server adds accelerated hardware for compatible workloads such as AI models and image generation. An app using an external AI API may only need a VPS." },
    { question: "Can I search for a particular plan, such as KVM 2?", answer: "Yes. Search by provider, plan name, or specifications—for example, KVM2, KVM 2, or VPS with 8 GB RAM. Plan names are provider-specific, so compare the actual hardware and terms before choosing." },
    { question: "Does the listed price include everything?", answer: "Prices are recorded manually. Read the product’s terms, commitment, upfront payment, renewal rate and checked date. Missing prices stay unknown and do not match a strict budget. Confirm taxes, extras and the final checkout with the provider." },
    { question: "Will someone manage the server for me?", answer: "A self-managed plan usually means you handle installation, updates, security, and recovery. Managed support varies by provider. Use the management filter and confirm exactly what the provider includes." },
    { question: "How are providers and recommendations selected?", answer: "The catalog covers our approved partners. We may earn a commission through our links. Commission does not affect matching or sorting. Prices and availability can change; confirm the final offer with the provider." },
  ],
};
