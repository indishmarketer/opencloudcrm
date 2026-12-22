import { Layers, Settings2, Tag, Cpu } from "lucide-react";
const ICONS = [Layers, Settings2, Tag, Cpu];

export default function ProviderHighlights({name,items}:{name:string;items:{heading:string;body:string}[]}) {
  if(!items.length) return null;
  return <section className="sd-highlights"><h2>What to Know Before Choosing {name}</h2><div className="sd-highlights-grid">{items.map((item,i)=>{
    const Icon=ICONS[i%ICONS.length];
    return <div key={i} className="sd-highlight-card"><Icon size={18}/><div><h3>{item.heading}</h3><p>{item.body}</p></div></div>;
  })}</div></section>;
}
