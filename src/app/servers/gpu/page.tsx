import type { Metadata } from "next";
import ServerFinderPage from "@/components/servers/ServerFinderPage";

export const metadata: Metadata = { title: "Compare GPU Server Rentals", description: "Find GPU rentals by model, VRAM per GPU, location, billable hours, and cost. Compare whole-instance rates, storage, and commitment terms.", alternates: { canonical: "/servers/gpu" } };
export const dynamic = "force-dynamic";
export default function Page() { return <ServerFinderPage category="gpu" />; }
