"use client";

import { useState } from "react";
import DirectoryToolCard, { type DirectoryToolCardData } from "@/components/DirectoryToolCard";
import ToolCompareTray from "@/components/ToolCompareTray";

export default function CategoryToolsGrid({
  categorySlug,
  categoryName,
  tools,
}: {
  categorySlug: string;
  categoryName: string;
  tools: DirectoryToolCardData[];
}) {
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);

  function toggleCompare(slug: string) {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return prev;
      return [...prev, slug];
    });
  }

  const selectedTools = compareSlugs
    .map((slug) => tools.find((t) => t.slug === slug))
    .filter((t): t is DirectoryToolCardData => Boolean(t));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t) => (
          <DirectoryToolCard
            key={t.slug}
            tool={t}
            compareSelected={compareSlugs.includes(t.slug)}
            onToggleCompare={() => toggleCompare(t.slug)}
          />
        ))}
      </div>

      <ToolCompareTray
        categorySlug={categorySlug}
        categoryName={categoryName}
        selected={selectedTools}
        onRemove={(slug) => setCompareSlugs((prev) => prev.filter((s) => s !== slug))}
        onClear={() => setCompareSlugs([])}
      />
    </>
  );
}
