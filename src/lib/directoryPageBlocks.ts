import { getBlockDef, type PageBlock } from "@/lib/pageBlocks";
import { DEFAULT_DIRECTORY_HERO, directoryHeroFromBlocks } from "@/lib/directoryPageHero";
import { escapeHtml } from "@/lib/escapeHtml";

const element = (id: string, type: string, props: Record<string, unknown>): PageBlock => ({ id, type, props });
const paragraph = (id: string, value: string, props: Record<string, unknown> = {}) =>
  element(id, "richText", { html: `<p>${escapeHtml(value)}</p>`, width: "wide", ...props });

/** The directory's initial layout uses the same section and element types as any other page. */
export function directoryPageBlocks(legacy?: PageBlock): PageBlock[] {
  const hero = legacy ? directoryHeroFromBlocks([legacy]) : DEFAULT_DIRECTORY_HERO;
  const description = hero.text.replaceAll("{{count}} ", "");
  const note = hero.listingNote.replaceAll("{{price}}", "the current listing fee");
  const headingLevel = hero.headingTag === "p" ? "h2" : hero.headingTag;
  const eyebrow = hero.eyebrowTag === "p"
    ? paragraph("tools-eyebrow", hero.eyebrow.toUpperCase(), { textColor: "#e3efff", textAlign: "center", fontSize: 14, fontWeight: "bold", paddingY: 0, paddingX: 0 })
    : element("tools-eyebrow", "heading", { text: hero.eyebrow, level: hero.eyebrowTag, textColor: "#a3a3a3", textAlign: "center", fontSize: 14, fontWeight: "bold", paddingY: 0, paddingX: 0 });
  return [
    element("tools-hero", "row", {
      columns: "1", gap: "sm", paddingY: 88, paddingX: 32, sideGap: 24, mobile: { sideGap: 16 }, maxWidth: 1380, sectionWidth: "contained",
      backgroundColor: "", backgroundPattern: "sky", patternColor: "#242424", borderRadius: 28, items: [[
        eyebrow,
        element("tools-headline", "heading", { text: hero.heading, level: headingLevel, textAlign: "center", textColor: "#ffffff", fontSize: 60, lineHeight: 105, mobile: { fontSize: 48, lineHeight: 100 }, fontWeight: "bold", paddingY: 0, paddingX: 0 }),
        paragraph("tools-description", description, { textAlign: "center", textColor: "#f1f7ff", fontSize: 20, paddingY: 0, paddingX: 0 }),
        element("tools-search", "directorySearch", { ...getBlockDef("directorySearch")!.defaults, placeholder: hero.searchPlaceholder, submitLabel: hero.submitLabel }),
        paragraph("tools-listing-note", note, { textAlign: "center", textColor: "#e3efff", fontSize: 13, paddingY: 0, paddingX: 0 }),
        element("tools-logos", "directoryLogos", {}),
      ]],
    }),
    element("tools-results", "directoryResults", { paddingY: 48, paddingX: 24, maxWidth: 1152 }),
    element("tools-categories", "row", {
      columns: "1", gap: "sm", paddingY: 40, paddingX: 24, maxWidth: 1152,
      items: [[
        element("tools-categories-heading", "heading", { text: hero.categoriesHeading, level: "h2", fontSize: 24, fontWeight: "semibold", paddingX: 0 }),
        element("tools-categories-list", "directoryCategories", {}),
      ]],
    }),
  ];
}

/** Grey text tuned for the old black panel, mapped to near-white that reads
 * on the sky's blue. */
const SKY_TEXT: Record<string, string> = { "#a3a3a3": "#e3efff", "#b9b9b9": "#f1f7ff", "#999999": "#e3efff" };

/** Old published and draft pages are converted without discarding their other sections. */
export function upgradeDirectoryBlocks(blocks: PageBlock[]): PageBlock[] {
  const expanded = blocks.flatMap((block) => block.type === "builtIn" ? directoryPageBlocks(block) : [block]);
  return expanded.map((block) => {
    if (block.id !== "tools-hero" || block.type !== "row") return block;
    const props = block.props;
    const items = Array.isArray(props.items) ? props.items as PageBlock[][] : [];
    // The original near-black grid panel becomes the site's sky panel; a
    // hero someone has deliberately restyled (any other colour) is left alone.
    const legacyDarkGrid = props.backgroundPattern === "grid" && ["#0b0b0b", "#0a0a0a"].includes(String(props.backgroundColor).toLowerCase());
    const columns = items.map((column) => column.map((item) => {
      if (item.id === "tools-headline" && item.type === "heading") {
        const mobile = item.props.mobile && typeof item.props.mobile === "object" ? item.props.mobile as Record<string, unknown> : {};
        return item.props.lineHeight === undefined
          ? { ...item, props: { ...item.props, lineHeight: 105, mobile: { fontSize: 48, lineHeight: 100, ...mobile } } }
          : item;
      }
      if (item.id === "tools-search" && item.type === "directorySearch") {
        const merged = { ...getBlockDef("directorySearch")!.defaults, ...item.props };
        // Migrate legacy dark search bar props to the crisp wide white bar.
        if (merged.searchBackgroundColor === "#262626" || merged.searchBackgroundColor === "#211f1a") {
          merged.searchBackgroundColor = "#ffffff";
        }
        if (merged.searchBorderColor === "#565656" || merged.searchBorderColor === "#5a4a30") {
          merged.searchBorderColor = "#e2e2e0";
        }
        // White and the retired brown brand colour both mean "use the
        // theme accent", so a palette change in the console reaches it.
        if (merged.searchButtonColor === "#ffffff" || String(merged.searchButtonColor).toLowerCase() === "#9c5f1f") merged.searchButtonColor = "";
        if (merged.searchButtonTextColor === "#000000") merged.searchButtonTextColor = "";
        if (!merged.searchWidth || Number(merged.searchWidth) <= 960) merged.searchWidth = 1040;
        return { ...item, props: merged };
      }
      if (legacyDarkGrid && typeof item.props.textColor === "string" && SKY_TEXT[item.props.textColor.toLowerCase()]) {
        return { ...item, props: { ...item.props, textColor: SKY_TEXT[item.props.textColor.toLowerCase()] } };
      }
      return item;
    }));
    const mobile = props.mobile && typeof props.mobile === "object" ? props.mobile as Record<string, unknown> : {};
    const sky = legacyDarkGrid ? { backgroundPattern: "sky", backgroundColor: "" } : {};
    return { ...block, props: { ...props, ...sky, ...(props.sideGap === undefined ? { sideGap: 24, mobile: { sideGap: 16, ...mobile } } : {}), items: columns } };
  });
}
