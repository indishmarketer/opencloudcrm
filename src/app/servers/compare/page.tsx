import type { Metadata } from "next";
import ServerComparison from "@/components/servers/ServerComparison";

export const metadata: Metadata = { title: "Compare Your Server Shortlist", description: "Compare selected VPS and GPU offers using the same usage assumptions.", robots: { index: false, follow: true }, alternates: { canonical: "/servers/compare" } };
export default function Page() { return <ServerComparison />; }
