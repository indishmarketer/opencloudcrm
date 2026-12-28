/** Moving-cloud sky for page covers (section rows set to the "Sky with
 * clouds" pattern, the /servers covers, the tool submission hero). Put it as
 * the first child of an element with the `sky-panel` class; styles live in
 * globals.css (.sky-panel / .sky-*).
 *
 * Arranged differently from the homepage hero on purpose: the cumulus bank
 * stays low along the bottom edge and two wisp layers drift in the top
 * corners, so the middle of the cover, where the headline, text and search
 * sit, is always clear blue. Same two cloud WebPs as the homepage (already
 * cached by the time someone gets here), moved by CSS transforms only. */
export default function SkyBackdrop() {
  return (
    <div aria-hidden="true" className="sky-backdrop">
      <img src="/hero/cloud-back.webp" alt="" width={1480} height={600} decoding="async" fetchPriority="low" className="sky-wisp sky-wisp-left" />
      <img src="/hero/cloud-back-sm.webp" alt="" width={820} height={332} decoding="async" fetchPriority="low" className="sky-wisp sky-wisp-right" />
      <div className="sky-bank">
        <picture>
          <source media="(max-width: 640px)" srcSet="/hero/cloud-front-sm.webp" />
          <img src="/hero/cloud-front.webp" alt="" width={1536} height={610} decoding="async" fetchPriority="low" />
        </picture>
      </div>
    </div>
  );
}
