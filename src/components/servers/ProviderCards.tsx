import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import type { DirectoryProvider } from "@/lib/servers/directory";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";

export default function ProviderCards({providers}:{providers:DirectoryProvider[]}) {
  return <div className="sd-provider-grid">{providers.map(provider=><Link className="sd-provider-card" key={provider.id} href={`/servers/providers/${provider.slug}`}>
    <div className="sd-provider-identity">{provider.logo_url?<SafeImage src={provider.logo_url} alt="" width={52} height={52}/>:<span className="sd-provider-initial">{provider.name[0]}</span>}<div><h3>{provider.name}</h3><p>{provider.product_count} {provider.product_count===1?'product':'products'}</p></div><span aria-hidden>→</span></div>
    {provider.summary&&<p className="sd-provider-summary">{provider.summary}</p>}
    <p className="sd-provider-types">{provider.categories.map(category=>CATEGORY_LABELS[category]).join(' · ')||'Products coming soon'}</p>
  </Link>)}</div>;
}
