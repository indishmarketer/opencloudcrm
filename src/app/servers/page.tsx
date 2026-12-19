import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";

export const metadata: Metadata = { title: "VPS & GPU Server Finder", description: "Find and compare VPS and GPU rental offers by workload, hardware, region, and estimated cost. See billing assumptions, verification dates, and trade-offs.", alternates: { canonical: "/servers" } };
export const dynamic = "force-dynamic";
export default function Page() { return <ServerFinderPage />; }
