import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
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
import ToolHeroCompareButton from "@/components/ToolHeroCompareButton";
import ToolShareButton from "@/components/ToolShareButton";
import { serializeJsonLd } from "@/lib/jsonLd";
import { SITE_NAME, OG_LOCALE } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import {
  PRICING_LABELS,
  metaFromDescription,
  parseStructuredToolContent,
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
  const ogImageUrl = `/tools/${tool.category_slug}/${tool.slug}/opengraph-image`;
  const description = metaFromDescription(tool.description) || tool.tagline || `${tool.name} in our tools directory.`;
  const ogTitle = `${tool.name} — ${tool.category_name || "Software"} Review & Pricing`;
  return {
    title: tool.name,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: "website",
      title: ogTitle,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      locale: OG_LOCALE,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: `${tool.name} overview` }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [ogImageUrl],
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

  const sameCategoryTools = allTools.filter((t) => t.category_slug === categorySlug);
  const related = sameCategoryTools.filter((t) => t.slug !== slug).slice(0, 3);

  const pricingLabel = PRICING_LABELS[tool.pricing_type] || tool.pricing_type;
  const domain = cleanDomain(tool.website_url);
  const {
    aboutSummary,
    highlights,
    whoItsFor,
    limitations,
    pricingDetail,
    alternativesDetail,
  } = parseStructuredToolContent(tool);

  const quickDetails: QuickDetailRow[] = Array.isArray(tool.quick_details) && tool.quick_details.length > 0
    ? tool.quick_details
    : [
        {
          label: "Pricing Model",
          value: pricingDetail || tool.pricing_summary || pricingLabel,
        },
        {
          label: "Category",
          value: tool.subcategory ? `${tool.category_name} · ${tool.subcategory}` : (tool.category_name || "Software"),
        },
        ...(alternativesDetail ? [{ label: "Alternatives", value: alternativesDetail }] : []),
        {
          label: "Website",
          value: domain,
        },
        {
          label: "Last Verified",
          value: formatVerifiedMonth(tool.verified_at || tool.updated_at || tool.created_at),
        },
      ];

  const schemaImages = Array.from(
    new Set([
      ...tool.screenshots,
      ...(tool.logo_url ? [tool.logo_url] : []),
      `${SITE_URL}/tools/${tool.category_slug}/${tool.slug}/opengraph-image`,
    ]),
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tools Directory", item: `${SITE_URL}/tools` },
          {
            "@type": "ListItem",
            position: 3,
            name: tool.category_name || "Category",
            item: `${SITE_URL}/tools/${tool.category_slug}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: tool.name,
            item: `${SITE_URL}/tools/${tool.category_slug}/${tool.slug}`,
          },
        ],
      },
      {
        "@type": "SoftwareApplication",
        name: tool.name,
        description: tool.tagline || metaFromDescription(tool.description) || undefined,
        applicationCategory: tool.category_name,
        operatingSystem: "Web",
        url: `${SITE_URL}/tools/${tool.category_slug}/${tool.slug}`,
        sameAs: tool.website_url,
        image: schemaImages,
        ...(tool.screenshots.length > 0 ? { screenshot: tool.screenshots } : {}),
        ...(highlights.length > 0 ? { featureList: highlights } : {}),
        ...(tool.created_at ? { datePublished: tool.created_at } : {}),
        ...(tool.updated_at ? { dateModified: tool.updated_at } : {}),
        ...(tool.rating != null
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: Number(tool.rating),
                bestRating: 5,
                worstRating: 1,
                ratingCount: Math.max(1, Number(tool.review_count) || 1),
              },
            }
          : {}),
        ...(tool.pricing_type === "free" || tool.pricing_type === "free_api"
          ? { offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } }
          : {}),
      },
      ...(answeredQuestions.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: answeredQuestions.map((qa) => ({
                "@type": "Question",
                name: qa.question,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: qa.answer || "",
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <div className="mx-auto max-w-5xl px-6 py-8 sm:py-12">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

        <ToolPageQuickNav
          prevTool={prevTool ? { slug: prevTool.slug, name: prevTool.name, category_slug: prevTool.category_slug || categorySlug } : null}
          nextTool={nextTool ? { slug: nextTool.slug, name: nextTool.name, category_slug: nextTool.category_slug || categorySlug } : null}
          tools={allTools.map((t) => ({
            slug: t.slug,
            name: t.name,
            tagline: t.tagline,
            category_slug: t.category_slug || categorySlug,
            category_name: t.category_name,
            subcategory: t.subcategory,
            pricing_type: t.pricing_type,
            logo_url: t.logo_url,
            featured: t.featured,
            rating: t.rating,
          }))}
          categories={categories.map((c) => ({ slug: c.slug, name: c.name, tool_count: c.tool_count }))}
        />

        {/* Dark hero card */}
        <section className="mt-5 rounded-2xl bg-[#111111] bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:36px_36px] p-6 text-paper shadow-sm sm:p-8">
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
                      <StarRating rating={tool.rating} size="lg" dark />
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
                <ToolHeroCompareButton
                  currentTool={{ slug: tool.slug, name: tool.name }}
                  categorySlug={tool.category_slug || categorySlug}
                  categoryName={tool.category_name || "this category"}
                  sameCategoryTools={sameCategoryTools.map((t) => ({
                    slug: t.slug,
                    name: t.name,
                    logo_url: t.logo_url,
                    rating: t.rating,
                    pricing_type: t.pricing_type,
                  }))}
                />
                <ToolShareButton
                  title={`${tool.name} — ${tool.category_name || "Tool"} Review & Details`}
                  subtitle={tool.tagline || undefined}
                  path={`/tools/${tool.category_slug}/${tool.slug}`}
                  variant="dark"
                  label="Share Tool"
                />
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

        {/* About & What You Can Do — concise summary + 2-column green checkmark pointers */}
        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold text-ink">About &amp; What You Can Do</h2>
          <div className="mt-3 rounded-2xl border border-line bg-white p-6 shadow-xs sm:p-7">
            <p className="text-sm leading-relaxed text-ink-soft sm:text-base">
              {aboutSummary || `${tool.name} is a ${pricingLabel.toLowerCase()} ${tool.category_name?.toLowerCase() || "software"} tool.`}
            </p>

            {highlights.length > 0 && (
              <ul className="mt-5 grid gap-x-6 gap-y-2.5 border-t border-line pt-5 sm:grid-cols-2">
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

        {/* Who It's For & Limitations — always rendered */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">Who It&apos;s For &amp; Limitations</h2>
          <div className="mt-4 grid gap-8 rounded-2xl border border-line bg-white p-6 shadow-xs sm:p-8 md:grid-cols-2">
            <div>
              <h3 className="font-display text-base font-semibold text-ink">Who It&apos;s For</h3>
              <ul className="mt-3 space-y-2.5">
                {whoItsFor.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm leading-6 text-ink-soft">
                    <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-emerald-600">
                      <path fill="currentColor" fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
                    </svg>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-base font-semibold text-ink">Limitations</h3>
              <ul className="mt-3 space-y-2.5">
                {limitations.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm leading-6 text-ink-soft">
                    <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-amber-600">
                      <path fill="currentColor" fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
                    </svg>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Quick Details & Pricing */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">Quick Details &amp; Pricing</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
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
                <div key={qa.id} className="rounded-2xl border border-line bg-white p-5 shadow-xs">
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
                <div key={item.slug} className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-xs">
                  <div className="flex items-start gap-3">
                    {item.logo_url ? (
                      <SafeImage
                        src={item.logo_url}
                        alt={`${item.name} logo`}
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-xl border border-line bg-white object-contain p-1"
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
                    className="mt-auto block pt-4"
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
