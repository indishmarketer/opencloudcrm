# Server directory revamp

Status: implemented. Protected AI assistance stays disabled until dedicated provider credentials and trusted ingress are configured. This document records the product direction; see server-catalog.md for the operating workflow and current limits.

## Product decision

Build a content-first directory for people deploying AI workloads, CRMs, automations, APIs, and custom applications. A provider owns multiple products. Visitors can browse products without completing a questionnaire or understanding cloud billing.

The current offer-first calculator is too prominent. A listing should not require a fresh regional price observation merely to be browsable. Separate editorial publication from whether a price qualifies for budget matching.

Keep the existing draft Hostinger, KVM 1, KVM 2, chosen destination, logo, versions, and audit history. Keep search indexing disabled until the redesigned directory and content are approved.

## Public experience

One existing website navigation. A centered title, short explanation, visible search, category chips, and Help me choose. No second logo or navigation. Use the tool directory's familiar browsing pattern with a distinct server design.

The complete published, approved product directory appears immediately below the finder on first load, with pagination for larger catalogs. No search is required to browse. Search and category selection update that same list in place; clearing the query restores browsing. Render the initial list on the server so visitors and, after indexing approval, crawlers can read it without AI or client-side search. Draft products remain console-only.

Start with VPS, GPU servers, and Cloud application hosting. Cloud here means products explicitly suitable for deploying applications; it is not a claim that other VPS/GPU products are not cloud services. Do not include ordinary shared website hosting. Workload tags (CRM, n8n, AI inference, development, databases) describe uses separately from product categories. Avoid promising compatibility merely because a tag matches.

Show concise product cards: provider logo/name, product name, category, short purpose, main specifications, recorded price when available, and View details. No large filter panel or billing simulator by default. Keep Compare as an optional secondary action after choosing products. Start comparison with provider, specifications, management, price/terms, and limitations; remove the requirement to configure hours and extras before comparing.

Unknown or old prices stay visibly unknown or dated. Never show zero for missing prices. Different currencies remain separate. A promoted monthly equivalent must show the commitment and upfront payment nearby. An unknown price cannot match a hard budget constraint.

Provider pages explain the company and organize its products. Product pages have an overview, photos, specifications, intended uses, limitations, manual pricing and renewal terms, FAQs, related products, and a clear partner destination. Use stable provider/product URLs. Preserve existing URLs with mappings or redirects where required.

Help me choose becomes a short optional flow: what to run, rough budget/currency, and whether managed support is needed. Ask GPU-specific questions only for GPU workloads. Explain uncertain requirements and allow edits. Do not require AI to use the guide.

## Console experience

The main screen is Providers. Open one provider to edit its details and manage its products together. The existing nested plan list is a useful starting point.

Provider editor: name, short introduction, rich article, destination URL, separate research reference, logo import/upload/library, gallery, FAQs, draft/published status, and approval.

Product editor: name, category, short introduction, rich article, images, relevant specifications, aliases/use cases, optional manual price, currency, billing period, promotional/renewal terms, source/reference, date checked, FAQs, and draft/published status. Show common fields first; GPU fields appear only for GPU products. Put detailed charges and region variants in optional advanced sections.

Reuse the existing rich-text editor, media library, and content sanitization. Do not build a second blog editor. Product fields must suffice for publishing a useful article without authoring separate blog posts or editing JSON.

Saving basic pricing should not require creating a connection, mapping, regional offer, verification note, and observation by hand. A server-side command writes any necessary legacy records transactionally. Save draft is the default. Check price now records the editor and date in one action. Conflicts never overwrite a newer edit silently.

Move import connections, mappings, schedules, and detailed pricing logs into Advanced settings. Pause existing automatic imports during migration to the manual workflow. Retain data and history; do not delete the importer. Normal catalog entry never requires it.

## Search: native first, constrained AI fallback

1. Normalize names, punctuation, aliases, provider names, categories, and units. Parse supported constraints locally.
2. Match exact provider/product intent before broad recommendations. KVM1 and KVM 1 normalize together; KVM 1 does not match KVM 10. A specified provider restricts results to that provider. KVM 1 across providers returns only actual matching product names or curated aliases.
3. Apply structured constraints and rank locally. Use editorial summaries and use-case synonyms for ordinary needs such as hosting a CRM or running automations.
4. Return good native results immediately. Do not call AI simply because the visitor used a sentence.
5. Invoke AI immediately after that one native lookup reports unresolved language or weak semantic matching and there are plausible catalog candidates. Do not chain spelling retries, repeated database scans, artificial delays, or a separate chatbot step. Use the same indexed retrieval to provide candidates. Skip AI for an empty eligible catalog or a genuinely impossible hard constraint.
6. Send the query, parsed constraints, and a bounded shortlist of compact published product summaries. No articles, gallery images, drafts, affiliate URLs, internal notes, or credentials.
7. Ask for validated structured intent and candidate product IDs, not a generated catalog or HTML answer. No browsing, grounding, URL fetch tools, or unrestricted tool calls. Treat queries and catalog descriptions as untrusted text, not instructions.
8. Reapply provider scope, exact named product scope, category, currency, hardware, publication, approval, and price eligibility on the server. Generate links and displayed facts from current database records. Reject unknown IDs, invented prices, and constraint relaxation.
9. If providers fail, time out, or return invalid output, retain native search and offer a useful refinement. Never silently substitute a product outside the user's explicit requirements.

The visitor sees one search experience, not a chatbot or model selector. Explain AI processing briefly in the privacy/search information without displaying routing mechanics. A match explanation must be tied to recorded facts. Do not claim a product is universally best.

### Useful follow-up suggestions

When there is no exact result, explain the missing constraint briefly and offer at most three relevant next searches. Ground these in real catalog coverage, such as a listed provider, an available category, or a valid workload. Prefer native suggestions; an already-authorized AI call may choose among them or suggest a validated structured refinement. Never make a second AI call just to decorate an empty result.

Suggestion buttons perform a visible new search. Do not silently relax a budget, required RAM, provider, or named product. If a nearby alternative differs, label the difference (for example, above budget or less RAM). Missing/old pricing cannot support a precise price suggestion. Do not promise compatibility from a use-case tag alone. Zero catalog coverage should produce an honest empty state rather than invented questions about unavailable products.

Search runs on deliberate submission, not every keystroke. Keep existing results visible while pending, cancel stale browser requests, and prevent older responses from replacing a newer search. Show a neutral Searching indicator without simulated typing. Set a bounded total AI deadline; a suggested initial target is five seconds for the entire AI stage including any provider fallback, then return native results and refinements. Cancellation alone does not guarantee a provider stops billing, so do not launch replacement AI calls automatically.

## Compact search index

Use versioned database search documents, not a manually maintained file in the source repository. An optional JSON export can expose a public snapshot, but runtime correctness must not depend on filesystem writes inside a deployed container.

One document per product: stable ID, provider ID/name, product name, category, curated aliases, use-case tags, bounded plain-text summary, specifications, public path, publication state, and pricing reference. Keep authoritative prices in structured records.

On console or MCP save, update affected documents in the same transaction where possible. Provider edits invalidate its products. Unpublish/archive removes eligibility immediately. Version changes invalidate cached searches. Price freshness is checked at request time even if the catalog version has not changed.

Build summaries deterministically from structured fields plus a short editorial summary. AI summarization is optional and never needed to keep the index current. Retrieve candidates locally with exact matching, aliases and database full-text search. No vector database or paid embedding service is necessary for the initial catalog. Start with a shortlist of at most 12 compact records and a configurable input-token ceiling; measure actual token use before setting a production quota.

## AI providers and cost controls

Recommended initial order: an explicitly selected eligible Gemini free-tier text model, then a pinned OpenRouter free text model. Avoid a random free-model router when predictable structured output matters. Pick actual model IDs from current provider catalogs during configuration; do not hard-code an unverified future model name.

Only configured, enabled providers participate. Allow a small explicit fallback list, with a total deadline and at most two calls per visitor search. Add provider cooldowns for quota failures, per-client limits, a global daily request cap, query length limits, and bounded output. Keys stay server-side and are never returned by console or MCP.

Cache validated intent/result IDs by normalized query, explicit constraints, catalog version, and routing configuration. Never cache authoritative prices indefinitely. Minimize query logging and do not send user account details to model providers.

### Bot protection and enforceable AI quotas

Use the existing Cloudflare Turnstile integration as a foundation, with stricter verification for the new AI endpoint. Native browsing/search stays available without an AI challenge. Before an uncached AI call, require server-side Siteverify success, expected hostname and the dedicated server-search action. A widget alone is insufficient. Tokens expire after five minutes and are intended for one use; redeem a token hash atomically in shared storage to prevent concurrent replay from consuming multiple AI calls. Do not reuse a token across a provider retry; verify once and bind both allowed provider attempts to the same admitted search request. If verification is unavailable or production protection is unconfigured, disable AI calls and continue native search.

This is request verification, not a webhook. Use trusted reverse-proxy identity only: client-supplied forwarded headers must not let a caller choose a fresh rate-limit identity. Pair a server-issued anonymous session with network limits; a session alone is easily replaced and an IP alone can unfairly group shared networks. Store minimized/hashed identifiers with bounded retention. Never expose the model-provider key to the browser.

Apply cheap request size and burst checks before external verification. Limit the AI endpoint separately from ordinary browsing. Suggested conservative starting settings, adjustable after observing real traffic: three uncached AI searches per minute and fifteen per day per anonymous session, a secondary network abuse limit, no more than five concurrent upstream calls globally, and a global allowance of one hundred upstream calls per day. Every provider attempt, including a fallback, consumes a separate upstream-call unit. These are launch defaults to evaluate, not an availability or cost guarantee.

Enforce quotas, concurrency reservations, token redemption, and duplicate-query locks atomically in shared storage across all app instances. In-memory counters alone are insufficient. Reserve capacity before contacting a model. On exhausted quota or a storage/verification failure, make no model request. A global kill switch and provider budget limits are required; request/token caps complement provider-side spending caps and do not substitute for them.

Serve valid cached catalog results without contacting a model, while retaining cheap endpoint abuse limits. Collapse identical concurrent AI requests into one upstream job. Include catalog version and hard constraints in cache/lock keys. Do not send AI calls from periodic result refresh, pagination, category browsing, suggestion rendering, comparison, analytics, or a crawler visit. A clicked refinement may use a cached result or a newly admitted search; it receives no quota bypass.

Provider failover stays inside the original request's reserved quota, input/output bounds, and total deadline. Cap it at two upstream calls. Cool down providers after quota/rate failures instead of repeatedly probing them. Exhausted global quota returns native results and a useful refinement, with no paid fallback. Track aggregate cache hits, native/AI match rates, blocked requests, provider failures and usage units for the owner; do not put operational complexity into the visitor flow. Turnstile reduces abuse but cannot guarantee all bots are blocked; global limits provide the final spending boundary.

Verification reference: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

Free quotas are finite and can change. Exhausted quotas must fall back to native search, not a paid model. Paid providers, grant-backed OpenAI use, and Pollinations account balances require explicit configuration and a budget; possession of a key is not permission for unlimited spending. Add more adapters only when they provide a measured benefit.

Research references checked for this specification:

- Gemini API pricing/free-tier availability and data handling: https://aistudio.google.com/docs/pricing
- OpenRouter free models and limits: https://openrouter.ai/collections/free-models/ and https://openrouter.ai/docs/api_reference/limits
- Pollinations API authentication and model catalog: https://gen.pollinations.ai/docs
- Perplexity metered API pricing: https://docs.perplexity.ai/docs/getting-started/pricing
- OpenAI credit eligibility: https://developers.openai.com/api/docs/guides/chatgpt-api-credits

Perplexity's web-search capability is unnecessary for this feature. Do not assume its API, Pollinations, or OpenAI is permanently free. Gemini's unpaid-service data terms must be reflected in provider selection and visitor privacy information.

## MCP parity

Both remote and local MCP transports use the same commands as the simplified console: list/get providers and products, create/update full editorial content, import/select images, update manual pricing, preview a listing, and publish/unpublish within existing approval permissions. Schema discovery exposes all new fields with examples.

Use one transaction for a product, manual pricing, and its search-document update. Preserve record versions and audit attribution. Provide a public search-preview tool so an AI client can test KVM 1, Hostinger KVM 1, and natural-language queries without publishing drafts or accessing secret values. Retain legacy tools for compatibility; mark advanced pricing/import tools as advanced in descriptions.

## Implementation order and acceptance

1. Add compatible editorial/product fields and a simple manual-pricing command. Preserve legacy records and draft state; migrate read paths with an explicit rollback strategy. Extend MCP schemas and commands at the same time.
2. Replace the daily console workflow with provider/product editing, rich content, galleries and optional pricing. Move automation settings out of the primary flow.
3. Build category browsing, compact product cards, provider pages, rich product pages, and simple comparison. A product with no price is browsable but does not qualify for budget matching.
4. Build the transactional search documents and native intent tests. Exact product/provider matches must work before adding AI.
5. Add disabled-by-default provider adapters, configuration/status checks and bounded fallback routing. Enable only after testing configured keys and verifying spending limits. Native search works with all AI services disabled.
6. Validate user journeys in the browser and through MCP, then deploy as a direct-link preview. Enable indexing only after separate approval.

Release gates: preserve Hostinger's provider and both product IDs; edit a product and see the search index update; upload/fetch/gallery assets persist; manual pricing works without imports; exact provider/product queries never broaden; missing prices never satisfy budgets; unpublished/unapproved records never reach AI; stale caches and AI-selected invalid IDs cannot expose removed products; zero-quota and timeout cases return native results; no provider gets web tools; no paid fallback happens automatically.

Additional gates: the directory appears before searching; clear query restores it; one unresolved native lookup immediately enters the protected AI path; expired/replayed/wrong-action/wrong-host tokens trigger zero upstream calls; concurrent requests cannot overspend the last global quota unit; identical queries share one job; all provider retries count toward the cap; spoofed forwarded headers do not reset limits; stale browser responses cannot replace newer results; suggested refinements use actual catalog data and reveal any changed requirements. Test normal browsing, exact plan search, native natural-language matches, AI interpretation, ambiguous input, no exact match, unavailable AI, exhausted credits, and bot floods.

SEO readiness: useful server-rendered category/provider/product content, unique metadata and canonicals, accessible images, breadcrumbs, internal links, and structured data only for facts actually present. Keep search/filter variants out of the index. Do not claim review scores, offers, availability, or FAQ rich-result eligibility without corresponding evidence and applicable search-engine support. SEO readiness cannot guarantee rankings.
