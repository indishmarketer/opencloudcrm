import SafeImage from "@/components/SafeImage";
import { sanitizeBlogHtml } from "@/lib/sanitizeBlogHtml";
import type { Editorial } from "@/lib/servers/editorial";
export default function DirectoryArticle({content,description}:{content:Editorial;description:string}) {
  return <div className="sd-editorial">
    {content.article_html?<article className="sf-prose" dangerouslySetInnerHTML={{__html:sanitizeBlogHtml(content.article_html)}}/>:description&&description!==content.summary&&<article className="sf-prose"><p>{description}</p></article>}
    {content.gallery.length>0&&<section className="sd-gallery" aria-label="Product images">{content.gallery.map((image,i)=><figure key={i}><SafeImage src={image.url} alt={image.alt} width={900} height={550} className="h-auto w-full rounded-2xl"/>{image.alt&&<figcaption>{image.alt}</figcaption>}</figure>)}</section>}
    {content.faqs.length>0&&<section className="sf-faq"><h2>Questions and answers</h2>{content.faqs.map((f,i)=><details key={i}><summary>{f.question}<span aria-hidden>+</span></summary><p>{f.answer}</p></details>)}</section>}
  </div>;
}
