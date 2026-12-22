"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function ServerAdminNav() {
  const path=usePathname();
  return <nav aria-label="Hosting directory management" className="flex flex-wrap gap-6 border-b border-line pb-4 text-sm">
    {[['/console/servers','Providers'],['/console/servers/content','Directory page'],['/console/servers/search','Search settings']].map(([href,label])=><Link key={href} href={href} aria-current={path===href?'page':undefined} className={`-mb-[17px] border-b-2 pb-4 font-medium ${path===href?'border-accent text-ink':'border-transparent text-ink-soft hover:text-ink'}`}>{label}</Link>)}
    <Link href="/servers" target="_blank" className="ml-auto text-ink-soft">View directory ↗</Link>
  </nav>;
}
