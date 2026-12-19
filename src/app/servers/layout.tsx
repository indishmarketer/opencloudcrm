import Link from "next/link";
import { Cpu } from "lucide-react";
import "./servers.css";

export default function ServersLayout({ children }: { children: React.ReactNode }) {
  return <div className="sf"><div className="sf-container"><nav className="sf-local-nav" aria-label="Server finder navigation"><Link href="/servers" className="sf-wordmark"><Cpu size={22} aria-hidden="true" /> Server finder<span className="sf-pill">VPS + GPU</span></Link><div><Link href="/servers/vps">VPS servers</Link><Link href="/servers/gpu">GPU rentals</Link><Link href="/servers/find">Help me choose</Link><Link href="/servers/methodology">How it works</Link></div></nav>{children}</div></div>;
}
