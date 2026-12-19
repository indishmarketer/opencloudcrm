import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";

export const metadata: Metadata = { title: "Help Me Choose a Server", robots: { index: false, follow: true }, alternates: { canonical: "/servers/find" } };
export const dynamic = "force-dynamic";
export default function Page() { return <ServerFinderPage guided />; }
