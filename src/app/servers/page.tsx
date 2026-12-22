import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";
import { directoryQuerySchema } from "@/lib/servers/directorySearch";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/liveSiteUrl";

const title = "Compare VPS, GPU & Cloud Servers: Hosting Directory";
const description = "Search and compare VPS, GPU and cloud hosting plans side by side, with specifications, verified pricing and honest pros and cons.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/servers" }, openGraph: { type: "website", title, description, url: "/servers" }, twitter: { card: "summary_large_image", title, description } };
export const dynamic = "force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const p=await searchParams;const parsed=directoryQuerySchema.safeParse({q:p.q??'',category:p.category??'all',page:Number(p.page??1)});
  const jsonLd={"@context":"https://schema.org","@type":"CollectionPage",name:title,description,url:`${SITE_URL}/servers`,
    potentialAction:{"@type":"SearchAction",target:{"@type":"EntryPoint",urlTemplate:`${SITE_URL}/servers?q={search_term_string}`},"query-input":"required name=search_term_string"}};
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(jsonLd)}}/><ServerFinderPage query={parsed.success?parsed.data:directoryQuerySchema.parse({})}/></>;
}
