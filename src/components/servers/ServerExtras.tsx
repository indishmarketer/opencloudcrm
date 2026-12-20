import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import type { ServerFinderContent, ProviderLogo } from "@/lib/servers/contentSchema";
export default function ServerExtras({ content, logos }: { content: ServerFinderContent; logos: ProviderLogo[] }) {
  return <>
    {content.show_provider_logos && logos.length > 0 && <section className="sf-provider-logos" aria-label="Providers in this catalog"><h2>Providers in our catalog</h2><div className={`sf-logo-viewport ${logos.length > 3 ? "sf-logo-animated" : ""}`}><div className="sf-logo-track">{[false, ...(logos.length > 3 ? [true] : [])].map((copy) => <div key={String(copy)} className="sf-logo-set" aria-hidden={copy || undefined}>{logos.map((logo) => copy ? <span key={logo.slug} className="sf-provider-logo"><SafeImage src={logo.logo_url} alt="" width={120} height={44} /></span> : <Link key={logo.slug} href={`/servers/providers/${logo.slug}`} className="sf-provider-logo" aria-label={`Explore ${logo.name} plans`}><SafeImage src={logo.logo_url} alt={logo.name} width={120} height={44} /></Link>)}</div>)}</div></div></section>}
    {content.faqs.length > 0 && <section className="sf-faq" aria-labelledby="server-faq-title"><h2 id="server-faq-title">Questions before you choose</h2><div>{content.faqs.map((faq, index) => <details key={`${index}-${faq.question}`}><summary>{faq.question}<span aria-hidden="true">+</span></summary><p>{faq.answer}</p></details>)}</div><Link href="/servers/methodology" className="sf-text-link">Read our comparison methodology ↗</Link></section>}
  </>;
}
