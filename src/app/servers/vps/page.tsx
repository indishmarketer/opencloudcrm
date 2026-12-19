import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";

export const metadata: Metadata = { title: "Compare VPS Servers", description: "Compare published VPS offers by CPU, memory, storage, region, management, and estimated monthly costs. Check commitments, extras, and verified pricing sources.", alternates: { canonical: "/servers/vps" } };
export const dynamic = "force-dynamic";
export default function Page() { return <ServerFinderPage category="vps" />; }
