import { buildSafe } from "@/lib/db";
import { listCategories, listPublishedTools } from "@/lib/directory";
import { OG_SIZE, renderDirectoryOgCard } from "@/lib/toolsOgImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Tools Category Directory";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ category: string }> }) {
  const { category: slug } = await params;
  const [categories, tools] = await buildSafe(
    () => Promise.all([listCategories(), listPublishedTools({ category: slug })]),
    [[], []] as [Awaited<ReturnType<typeof listCategories>>, Awaited<ReturnType<typeof listPublishedTools>>],
  );
  const category = categories.find((c) => c.slug === slug);

  if (!category) {
    return renderDirectoryOgCard({
      eyebrow: "Tools Directory",
      title: "Compare Software & AI Tools",
      dark: true,
    });
  }

  return renderDirectoryOgCard({
    eyebrow: "Tool Category",
    title: `Best ${category.name}`,
    subtitle: category.description || `Compare ${tools.length} reviewed ${category.name.toLowerCase()} side by side.`,
    badges: [
      `${tools.length} ${tools.length === 1 ? "Tool" : "Tools"}`,
      ...tools.slice(0, 2).map((t) => t.name),
    ],
    dark: true,
  });
}
