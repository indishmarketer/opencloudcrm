import type { Metadata } from "next";
import { SITE_NAME } from "@/config/brand";

/** Google cuts titles at roughly 600px, about 60 characters. */
const MAX_TITLE = 60;

/**
 * The <title> for a page, as an absolute title so the layout's
 * "%s | Site" template can't make it worse. The brand suffix is added only
 * when it fits: a long title keeps its own words instead of losing them to
 * the "..." Google puts on anything past the limit, and a title that
 * already names the site (a hand-written meta title, "Newsletter by X")
 * isn't given the name a second time.
 */
export function seoTitle(title: string, siteName: string = SITE_NAME): Metadata["title"] {
  const clean = title.replace(/\s+/g, " ").trim();
  if (!clean) return { absolute: siteName };
  if (clean.toLowerCase().includes(siteName.toLowerCase())) return { absolute: clean };
  const branded = `${clean} | ${siteName}`;
  return { absolute: branded.length <= MAX_TITLE ? branded : clean };
}

/** The first candidate that fits Google's title width, else the last (the
 * shortest wording that still names the thing). Callers list candidates
 * from most to least descriptive. */
export function fitTitle(...candidates: string[]): string {
  return candidates.find((c) => c.length <= MAX_TITLE) ?? candidates[candidates.length - 1];
}

/** A plan's full name without the provider said twice, for plans whose own
 * name already starts with it ("DigiRDP Managed SSD VPS #1"). */
export function planFullName(providerName: string, planName: string): string {
  return planName.toLowerCase().startsWith(providerName.toLowerCase())
    ? planName
    : `${providerName} ${planName}`;
}
