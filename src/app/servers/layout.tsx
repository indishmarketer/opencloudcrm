import type { Metadata } from "next";
import { SERVER_DIRECTORY_PUBLIC_DISCOVERY } from "@/lib/serverDirectoryVisibility";
import "./servers.css";
import ServerShortlist from "@/components/servers/ServerShortlist";

export const metadata: Metadata = {
  robots: { index: SERVER_DIRECTORY_PUBLIC_DISCOVERY, follow: SERVER_DIRECTORY_PUBLIC_DISCOVERY },
};

export default function ServersLayout({ children }: { children: React.ReactNode }) {
  return <div className="sf"><div className="sf-container">{children}<ServerShortlist/></div></div>;
}
