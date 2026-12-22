import type { Metadata } from "next";
import { directoryProviders } from "@/lib/servers/directory";
import ProviderCards from "@/components/servers/ProviderCards";
import ServerQuickSearch from "@/components/servers/ServerQuickSearch";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"All Hosting Providers",description:"Browse every verified hosting provider in our directory.",alternates:{canonical:"/servers/providers"}};
export default async function AllProvidersPage(){
  const providers=await directoryProviders();
  return <>
    <ServerQuickSearch/>
    <header className="sf-page-heading"><h1>All Providers</h1><p>Browse {providers.length} verified hosting {providers.length===1?'provider':'providers'}.</p></header>
    {providers.length?<ProviderCards providers={providers}/>:<p className="sf-notice">Providers will appear here when they are published.</p>}
  </>;
}
