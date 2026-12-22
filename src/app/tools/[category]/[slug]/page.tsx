import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { defaultOgImages } from "@/lib/ogImage";
import {
  getPublishedToolBySlug,
  listCategoriesWithCounts,
  listPublishedQuestionsForTool,
  listPublishedTools,
} from "@/lib/directory";
import { StarRating } from "@/components/DirectoryToolCard";
import RelatedBlogPosts from "@/components/RelatedBlogPosts";
import SubmitToolCta from "@/components/SubmitToolCta";
import ToolPageQuickNav from "@/components/ToolPageQuickNav";
import ToolScreenshotsGallery from "@/components/ToolScreenshotsGallery";
import ToolAskQuestionButton from "@/components/ToolAskQuestionButton";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_NAME, OG_LOCALE } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import {
  PRICING_LABELS,
  metaFromDescription,
  splitAboutAndHighlights,
  type QuickDetailRow,
} from "@/lib/directoryFields";
import PageBlocks from "@/components/pageBlocks/PageBlocks";
import { getPublishedEntityBlocks, getPublishedPage } from "@/lib/sitePages";

export const revalidate = 300;

function isGithubLink(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "") === "github.com";
  } catch {
    return false;
  }
}

function cleanDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  }
}

function formatVerifiedMonth(raw: string | null | undefined): string {
  if (!raw) return "Verified";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "Verified";
  return `Verified ${d.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const tool = await getPublishedToolBySlug(slug);
  if (!tool || tool.category_slug !== category) return {};
  const canonicalPath = `/tools/${tool.category_slug}/${tool.slug}`;
  const description = metaFromDescription(tool.description) || tool.tagline || `${tool.name} in our tools directory.`;
  return {
    title: tool.name,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: tool.name,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      locale: OG_LOCALE,
      images: tool.screenshots[0]
        ? [{ url: tool.screenshots[0], alt: `${tool.name} screenshot` }]
        : tool.logo_url ? [{ url: tool.logo_url, alt: tool.name }] : await defaultOgImages(),
    },
  };
}

export default async function DirectoryToolPage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  if (!(await getPublishedPage("/tools"))) notFound();
  const { category: categorySlug, slug } = await params;
  const tool = await getPublishedToolBySlug(slug);
  if (!tool || tool.category_slug !== categorySlug) notFound();

  const [allTools, categories, answeredQuestions, extraSections] = await Promise.all([
    listPublishedTools(),
    listCategoriesWithCounts(),
    listPublishedQuestionsForTool(tool.id),
    getPublishedEntityBlocks("tool", tool.id),
  ]);

  const currentIdx = allTools.findIndex((t) => t.slug === slug);
  const prevTool = allTools.length > 1 && currentIdx >= 0
    ? allTools[(currentIdx - 1 + allTools.length) % allTools.length]
    : null;
  const nextTool = allTools.length > 1 && currentIdx >= 0
    ? allTools[(currentIdx + 1) % allTools.length]
    : null;

  const related = allTools
    .filter((t) => t.category_slug === categorySlug && t.slug !== slug)
    .slice(0, 3);

  const pricingLabel = PRICING_LABELS[tool.pricing_type] || tool.pricing_type;
  const domain = cleanDomain(tool.website_url);
  const { prose, highlights } = splitAboutAndHighlights(tool.description, tool.highlights);

  const quickDetails: QuickDetailRow[] = Array.isArray(tool.quick_details) && tool.quick_details.length > 0
    ? tool.quick_details
    : [
        {
          label: "Pricing Model",
          value: tool.pricing_summary ? `${pricingLabel} (${tool.pricing_summary})` : pricingLabel,
        },
        {
          label: "Category",
          value: tool.subcategory ? `${tool.category_name} · ${tool.subcategory}` : (tool.category_name || "Software"),
        },
        {
          label: "Website",
          value: domain,
        },
        {
          label: "Last Verified",
          value: formatVerifiedMonth(tool.verified_at || tool.updated_at || tool.created_at),
        },
      ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.name,
    description: tool.tagline || metaFromDescription(tool.description) || undefined,
    applicationCategory: tool.category_name,
    operatingSystem: "Web",
    url: `${SITE_URL}/tools/${tool.category_slug}/${tool.slug}`,
    sameAs: tool.website_url,
    image: tool.logo_url || undefined,
    ...(tool.pricing_type === "free" || tool.pricing_type === "free_api"
      ? { offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } }
      : {}),
    ...(tool.rating != null && tool.review_count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(tool.rating),
            reviewCount: tool.review_count,
          },
        }
      : {}),
  };

  return (
    <>
      <div className="mx-auto max-w-5xl px-6 py-10 sm:py-14">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

        <ToolPageQuickNav
          prevTool={prevTool ? { slug: prevTool.slug, name: prevTool.name, category_slug: prevTool.category_slug || categorySlug } : null}
          nextTool={nextTool ? { slug: nextTool.slug, name: nextTool.name, category_slug: nextTool.category_slug || categorySlug } : null}
          tools={allTools.map((t) => ({
            slug: t.slug,
            name: t.name,
            category_slug: t.category_slug || categorySlug,
            category_name: t.category_name,
            logo_url: t.logo_url,
          }))}
          categories={categories.map((c) => ({ slug: c.slug, name: c.name, tool_count: c.tool_count }))}
        />

        <p className="mt-4 text-xs text-ink-soft">
          <Link href="/tools" className="hover:text-ink">
            Tools Directory
          </Link>{" "}
          /{" "}
          <Link href={`/tools/${tool.category_slug}`} className="hover:text-ink">
            {tool.category_name}
          </Link>{" "}
          / <span className="text-ink">{tool.name}</span>
        </p>

        {/* Dark hero card */}
        <section className="mt-4 rounded-3xl bg-ink p-6 text-paper shadow-sm sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-center">
            <div className="min-w-0">
              <div className="flex items-start gap-4">
                {tool.logo_url ? (
                  <SafeImage
                    src={tool.logo_url}
                    alt={`${tool.name} logo`}
                    width={72}
                    height={72}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-paper/20 bg-paper object-contain p-1.5 sm:h-[72px] sm:w-[72px]"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-paper/30 bg-paper/10 font-display text-2xl font-semibold sm:h-[72px] sm:w-[72px]"
                  >
                    {tool.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h1 className="break-words font-display text-2xl font-bold leading-tight sm:text-3xl">
                    {tool.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/tools/${tool.category_slug}`}
                      className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-on transition-opacity hover:opacity-90"
                    >
                      {tool.category_name}
                    </Link>
                    <span className="rounded-md border border-paper/25 bg-paper/10 px-2.5 py-0.5 text-xs font-medium text-paper/90">
                      {pricingLabel}
                    </span>
                    {tool.subcategory && (
                      <Link
                        href={`/tools/${tool.category_slug}?subcategory=${encodeURIComponent(tool.subcategory)}`}
                        className="rounded-md border border-paper/20 px-2.5 py-0.5 text-xs text-paper/80 hover:bg-paper/10"
                      >
                        {tool.subcategory}
                      </Link>
                    )}
                  </div>
                  {tool.rating != null && (
                    <div className="mt-2.5">
                      <StarRating rating={tool.rating} reviewCount={tool.review_count} dark />
                    </div>
                  )}
                </div>
              </div>

              {tool.tagline && (
                <p className="mt-5 max-w-2xl text-sm leading-relaxed text-paper/80 sm:text-base">
                  {tool.tagline}
                </p>
              )}
            </div>

            <aside className="flex flex-col rounded-2xl border border-paper/15 bg-paper/[0.06] p-5">
              <p className="text-sm font-semibold text-paper">
                {tool.pricing_summary || pricingLabel}
              </p>
              {tool.pricing_note && (
                <p className="mt-1 text-xs leading-5 text-paper/70">{tool.pricing_note}</p>
              )}
              <div className="mt-4 flex flex-col gap-2.5">
                {/* Directory links remain nofollow by the owner's decision. */}
                <a
                  href={tool.website_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-on shadow-sm transition-opacity hover:opacity-90"
                >
                  {isGithubLink(tool.website_url) ? "View on GitHub" : "Visit Website"}{" "}
                  <span aria-hidden="true">↗</span>
                </a>
                <ToolAskQuestionButton toolSlug={tool.slug} toolName={tool.name} />
              </div>
              <p className="mt-3.5 flex items-center justify-center gap-1.5 text-center text-xs text-paper/65">
                <span className="truncate">{domain}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-emerald-400">
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="h-3.5 w-3.5 fill-current">
                    <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
                  </svg>
                  Verified
                </span>
              </p>
            </aside>
          </div>
        </section>

        {/* Screenshots carousel */}
        <ToolScreenshotsGallery
          toolName={tool.name}
          screenshots={tool.screenshots}
          alts={tool.screenshot_alts}
        />

        {/* About & What You Can Do */}
        {(prose.length > 0 || highlights.length > 0) && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-semibold text-ink">About &amp; What You Can Do</h2>
            <div className="mt-4 rounded-2xl border border-line bg-paper p-6 shadow-xs sm:p-8">
              {prose.length > 0 && (
                <div className="space-y-4 text-sm leading-relaxed text-ink-soft sm:text-base">
                  {prose.map((block, i) =>
                    block.type === "heading" ? (
                      <h3 key={i} className="pt-2 font-display text-lg font-semibold text-ink">
                        {block.text}
                      </h3>
                    ) : block.type === "list" ? (
                      <ul key={i} className="list-disc space-y-1.5 pl-5">
                        {block.items.map((item, j) => (
                          <li key={j}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p key={i}>{block.text}</p>
                    ),
                  )}
                </div>
              )}

              {highlights.length > 0 && (
                <ul className={`grid gap-x-6 gap-y-2.5 sm:grid-cols-2 ${prose.length > 0 ? "mt-6 border-t border-line pt-6" : ""}`}>
                  {highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                      <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-emerald-600">
                        <path fill="currentColor" fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
                      </svg>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* Who It's For & Limitations */}
        {(tool.who_its_for.length > 0 || tool.limitations.length > 0) && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-semibold text-ink">Who It&apos;s For &amp; Limitations</h2>
            <div className="mt-4 grid gap-8 rounded-2xl border border-line bg-paper p-6 shadow-xs sm:p-8 md:grid-cols-2">
              <div>
                <h3 className="font-display text-base font-semibold text-ink">Who It&apos;s For</h3>
                {tool.who_its_for.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-soft">No target audience notes added yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {tool.who_its_for.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm leading-6 text-ink-soft">
                        <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-emerald-600">
                          <path fill="currentColor" fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
                        </svg>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="font-display text-base font-semibold text-ink">Limitations</h3>
                {tool.limitations.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-soft">No known limitations noted yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {tool.limitations.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm leading-6 text-ink-soft">
                        <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-amber-600">
                          <path fill="currentColor" fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
                        </svg>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Quick Details & Pricing */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">Quick Details &amp; Pricing</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper shadow-xs">
            <dl className="divide-y divide-line">
              {quickDetails.map((row, idx) => (
                <div key={`${row.label}-${idx}`} className="grid gap-1 px-6 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-sm font-medium text-ink">{row.label}</dt>
                  <dd className="text-sm text-ink-soft">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Answered visitor questions */}
        {answeredQuestions.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-semibold text-ink">Questions &amp; Answers</h2>
            <div className="mt-4 space-y-3">
              {answeredQuestions.map((qa) => (
                <div key={qa.id} className="rounded-2xl border border-line bg-paper p-5 shadow-xs">
                  <p className="text-sm font-semibold text-ink">{qa.question}</p>
                  <p className="mt-2 text-sm leading-6 text-ink-soft">{qa.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* More in Category */}
        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-xl font-semibold text-ink">More in {tool.category_name}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <div key={item.slug} className="flex flex-col rounded-2xl border border-line bg-paper p-5 shadow-xs">
                  <div className="flex items-start gap-3">
                    {item.logo_url ? (
                      <SafeImage
                        src={item.logo_url}
                        alt={`${item.name} logo`}
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-xl border border-line bg-paper object-contain p-1"
                      />
                    ) : (
                      <div aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent-soft font-display text-sm font-semibold text-accent">
                        {item.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-semibold text-ink">{item.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <StarRating rating={item.rating} />
                        <span className="rounded-md border border-line bg-paper-soft px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                          {PRICING_LABELS[item.pricing_type] || item.pricing_type}
                        </span>
                      </div>
                    </div>
                  </div>
                  {item.tagline && (
                    <p className="mt-3 line-clamp-2 text-sm leading-5 text-ink-soft">{item.tagline}</p>
                  )}
                  <Link
                    href={`/tools/${item.category_slug}/${item.slug}`}
                    className="mt-auto pt-4 block"
                  >
                    <span className="block w-full rounded-lg border border-line py-2 text-center text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent">
                      View
                    </span>
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        <RelatedBlogPosts tool={tool} />

        <SubmitToolCta variant="wide" className="mt-12" />
      </div>

      {/* Extra sections added from the console (page builder). */}
      {extraSections.length > 0 && <PageBlocks blocks={extraSections} />}
    </>
  );
}
