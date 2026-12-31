/** Search snippet from a long description: the first paragraph, cut at a
 * word boundary near 155 characters. Skips heading and list lines. */
export function metaFromDescription(description: string | null | undefined, max = 155): string {
  const first = (description || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith("## ") && !p.startsWith("- "));
  if (!first) return "";
  const flat = first.replace(/\s+/g, " ");
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}...`;
}
