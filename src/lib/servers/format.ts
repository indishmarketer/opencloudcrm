/** Trims a free-form fact value ("4 TB advertised", "1 Gbps advertised") down to the leading
 * number+unit so compact spec boxes stay one line -- the full wording still shows in the
 * Technical Specifications table on the plan page. A value with no leading measurement (e.g.
 * "Published sources conflict; confirm before ordering") isn't a usable short spec, so it
 * returns null rather than dumping the raw sentence into a compact box. Shared by a client
 * card component and a server-rendered page, so it can't live inside a "use client" file. */
export function shortValue(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.match(/^[\d.]+\s*[A-Za-z%]+/)?.[0] ?? null;
}
