import { buildSafe } from "@/lib/db";
import { listCategoriesWithCounts, listPublishedTools } from "@/lib/directory";
import { OG_SIZE, renderDirectoryOgCard } from "@/lib/toolsOgImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Tools & Software Directory";
export const revalidate = 300;

export default async function Image() {
  const [tools, categories] = await buildSafe(
    () => Promise.all([listPublishedTools(), listCategoriesWithCounts()]),
    [[], []] as [Awaited<ReturnType<typeof listPublishedTools>>, Awaited<ReturnType<typeof listCategoriesWithCounts>>],
  );
  const activeCategories = categories.filter((c) => c.tool_count > 0).length;

  return renderDirectoryOgCard({
    eyebrow: "Tools & Software Directory",
    title: "Curated AI, Automation & Marketing Tools",
    subtitle: "Compare ratings, honest limitations, pricing models, and real capabilities side by side.",
    badges: [
      `${tools.length || "90+"} Verified Tools`,
      `${activeCategories || "10+"} Categories`,
      "Side-by-Side Compare",
    ],
    dark: true,
  });
}
