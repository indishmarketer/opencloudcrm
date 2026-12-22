import Link from "next/link";
import type { ReactNode } from "react";
import SafeImage from "@/components/SafeImage";
import type { DirectoryProvider } from "@/lib/servers/directory";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import { formatMoney } from "@/lib/servers/pricing";

/** Compact, scannable provider summary -- logo, name, plan count, starting price and
 * management type on one line. No long description paragraph here; that lives on the
 * provider's own page. `trailing` renders one more tile inside the same grid, e.g. a
 * "Browse all providers" card. */
export default function ProviderCards({providers,trailing}:{providers:DirectoryProvider[];trailing?:ReactNode}) {
  return <div className="sd-provider-grid">{providers.map((provider)=><Link className="sd-provider-card" key={provider.id} href={`/servers/providers/${provider.slug}`}>
    <div className="sd-provider-identity">{provider.logo_url?<SafeImage src={provider.logo_url} alt={`${provider.name} logo`} width={36} height={36}/>:<span className="sd-provider-initial">{provider.name[0]}</span>}<h3>{provider.name}</h3></div>
    <p className="sd-provider-meta">{provider.product_count} {provider.product_count===1?'plan':'plans'}{provider.starting_price&&<> · From {formatMoney(provider.starting_price.amount,provider.starting_price.currency)}/{provider.starting_price.period==='month'?'mo':'hr'}</>}{provider.management_summary&&<> · {provider.management_summary}</>}{!provider.product_count&&(provider.categories[0]&&<> · {CATEGORY_LABELS[provider.categories[0]]}</>)}</p>
  </Link>)}{trailing}</div>;
}
