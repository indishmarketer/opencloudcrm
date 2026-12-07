import sanitizeHtml from "sanitize-html";

export function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "strong", "em", "b", "i", "s", "blockquote", "ul", "ol", "li",
      "h2", "h3", "h4", "h5", "h6", "a", "img", "figure", "figcaption", "pre", "code",
      "table", "thead", "tbody", "tr", "th", "td", "hr", "span", "div",
      "iframe", "u", "svg", "rect", "line", "polygon", "text",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel", "class", "id"],
      img: ["src", "srcset", "sizes", "alt", "width", "height", "loading", "class"],
      td: ["colspan", "rowspan", "class"],
      th: ["colspan", "rowspan", "class"],
      iframe: ["src", "title", "width", "height", "allow", "allowfullscreen", "frameborder", "scrolling", "referrerpolicy", "class"],
      svg: ["viewBox", "xmlns", "width", "height", "class", "style"],
      rect: ["x", "y", "width", "height", "rx", "fill", "stroke", "stroke-width"],
      line: ["x1", "x2", "y1", "y2", "stroke", "stroke-width"],
      polygon: ["points", "fill", "stroke", "stroke-width"],
      text: ["x", "y", "fill", "font-size", "font-weight", "text-anchor"],
      "*": ["class", "id", "style", "data-cta-block"],
    },
    allowedSchemes: ["https", "mailto"],
    allowedSchemesByTag: { img: ["https"], iframe: ["https"] },
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "open.spotify.com"],
    allowProtocolRelative: false,
    allowedStyles: {
      "*": {
        color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i],
        "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i],
        background: [
          /^#[0-9a-f]{3,8}$/i,
          /^rgba?\([\d.,\s%]+\)$/i,
          // linear-gradient/radial-gradient with hex or rgb(a) color stops only -- no url(), no nested functions beyond rgb/rgba.
          /^(?:linear|radial)-gradient\(\s*(?:-?\d+(?:\.\d+)?deg|to\s+(?:top|bottom|left|right)(?:\s+(?:top|bottom|left|right))?|circle|ellipse)?\s*,?\s*(?:#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\))(?:\s+\d{1,3}%)?(?:\s*,\s*(?:#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\))(?:\s+\d{1,3}%)?)*\s*\)$/i,
        ],
        width: [/^\d+(?:\.\d+)?(?:px|%|rem|em)?$/],
        height: [/^(?:auto|\d+(?:\.\d+)?(?:px|%|rem|em)?)$/],
        "aspect-ratio": [/^\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?$/],
        margin: [/^[\d .%a-z-]+$/i],
        padding: [/^[\d .%a-z-]+$/i],
        border: [/^[#\d .a-z()-]+$/i],
        "border-bottom": [/^[#\d .a-z()-]+$/i],
        "border-radius": [/^\d+(?:\.\d+)?(?:px|%|rem|em)?$/],
        "box-shadow": [/^(?:-?\d+px|0)\s+(?:-?\d+px|0)\s+(?:\d+px|0)\s+(?:(?:-?\d+px|0)\s+)?(?:#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\))$/i],
        "font-family": [/^[a-z ,"'-]+$/i],
        "font-size": [/^\d+(?:\.\d+)?(?:px|rem|em|%)$/],
        "font-weight": [/^(?:normal|bold|[1-9]00)$/],
        "text-align": [/^(?:left|right|center|justify)$/],
        "text-decoration": [/^(?:none|underline)$/],
        "vertical-align": [/^(?:top|middle|bottom|baseline|text-top|text-bottom)$/],
        display: [/^(?:inline-block|block|inline)$/],
      },
    },
    transformTags: {
      // Guarantees noopener/noreferrer on any target="_blank" link without
      // discarding a rel the author already set -- e.g. "sponsored nofollow"
      // on a paid/affiliate link, which a plain overwrite here used to wipe.
      a: (_tagName, attribs) => {
        if (attribs.target !== "_blank") return { tagName: "a", attribs };
        const existing = (attribs.rel || "").split(/\s+/).filter(Boolean);
        const rel = Array.from(new Set([...existing, "noopener", "noreferrer"])).join(" ");
        return { tagName: "a", attribs: { ...attribs, rel } };
      },
    },
  });
}
