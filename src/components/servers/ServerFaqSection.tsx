import type { Editorial } from "@/lib/servers/editorial";

/** FAQ-only accordion for the plan and provider pages, wrapped in one bordered card.
 * The admin's legacy long-form article_html and gallery are no longer displayed here --
 * the structured sections (specs, best-for/limitations, pros/cons) replace that narrative. */
export default function ServerFaqSection({faqs,heading}:{faqs:Editorial["faqs"];heading:string}) {
  if(!faqs.length) return null;
  return <section className="sf-faq sd-faq-card"><h2>{heading}</h2><div className="sd-faq-list">{faqs.map((f,i)=><details key={i}><summary>{f.question}<span aria-hidden>+</span></summary><p>{f.answer}</p></details>)}</div></section>;
}
