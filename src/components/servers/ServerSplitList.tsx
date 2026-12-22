import type { ComponentType } from "react";

/** Two-column feature list used for both "Best For & Limitations" and "Pros & Cons" on the
 * plan page. Renders nothing when the admin hasn't filled either side in. */
export default function ServerSplitList({title,leftLabel,leftItems,leftIcon:LeftIcon,leftClass,rightLabel,rightItems,rightIcon:RightIcon,rightClass}:{
  title: string;
  leftLabel: string; leftItems: string[]; leftIcon: ComponentType<{ size?: number }>; leftClass: string;
  rightLabel: string; rightItems: string[]; rightIcon: ComponentType<{ size?: number }>; rightClass: string;
}) {
  if (!leftItems.length && !rightItems.length) return null;
  return <section className="sd-split-card"><h2>{title}</h2><div className="sd-split-grid">
    <div><h3>{leftLabel}</h3><ul className={leftClass}>{leftItems.map((item, i) => <li key={i}><LeftIcon size={14}/>{item}</li>)}</ul></div>
    <div><h3>{rightLabel}</h3><ul className={rightClass}>{rightItems.map((item, i) => <li key={i}><RightIcon size={14}/>{item}</li>)}</ul></div>
  </div></section>;
}
