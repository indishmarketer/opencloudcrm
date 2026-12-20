import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";
import { directoryQuerySchema } from "@/lib/servers/directorySearch";

export const metadata: Metadata = { title: "AI Server & Application Hosting Directory", description: "Explore VPS, GPU and cloud application hosting, with product guides, specifications, manual pricing and useful comparisons.", alternates: { canonical: "/servers" } };
export const dynamic = "force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const p=await searchParams;const parsed=directoryQuerySchema.safeParse({q:p.q??'',category:p.category??'all',page:Number(p.page??1)});
  return <ServerFinderPage query={parsed.success?parsed.data:directoryQuerySchema.parse({})}/>;
}
