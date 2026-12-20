import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Cloud Application Hosting',description:'Explore cloud hosting products for custom applications, APIs and business software.',alternates:{canonical:'/servers/cloud'}};
export default function Page(){return <ServerFinderPage category="cloud"/>;}
