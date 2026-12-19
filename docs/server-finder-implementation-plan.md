# VPS and GPU server finder implementation plan

Status: original implementation specification. The manual catalog, public finder, comparisons, and scheduled JSON imports are implemented. Other items below remain roadmap proposals. See [catalog administration](server-catalog.md) and [pricing import setup](server-pricing-imports.md) for current capabilities and operating instructions.

## 1. Product direction and scope

Build a dedicated `/servers` experience that helps visitors choose suitable VPS and GPU rental offers from approved affiliate partners. The main journey is workload -> requirements -> matching offers -> explained cost -> comparison -> provider checkout.

The first release uses deterministic parsing, curated workload rules, PostgreSQL queries, and explicit billing calculations. It has no AI dependency, visitor-triggered web search, or paid search service. Importers retrieve provider data in the background; visitors search the verified local catalog.

Launch scope:

- VPS plans and GPU rental instances, including on-demand and clearly separated interruptible offers.
- Guided finder, direct specification filters, supported phrase search, and shareable comparisons.
- Original provider and plan details, workload explanations, and a transparent methodology page.
- Dedicated administration for catalog, pricing, editorial content, import health, and publication.
- Manual entry and CSV import for all approved partners; automatic updates for partners with validated integrations.
- Anonymous browsing and comparison without registration.

Later scope: shared web hosting, dedicated servers, serverless inference, reserved-capacity calculators, public reviews, provider self-service submissions, accounts/saved searches, visitor price alerts, custom benchmarks, and AI assistance. Long-term introductory VPS offers remain supported in launch billing; complex cloud reservation products do not.

Use “best matches among our listed partners.” Affiliate commission must never influence matching or default ordering. Sponsored placement is separate and labeled, if introduced later.

## 2. Existing project integration

The project currently has Next.js App Router, React, TypeScript, Tailwind, PostgreSQL through `pg`, SQL migrations, a protected console, branded controls, system alerts, and claim/retry background-job patterns.

Reuse:

- Database access and transaction helpers from `src/lib/db.ts`.
- Console authentication and existing owner/admin distinctions.
- Console navigation/frame, `BrandSelect`, anchored popovers, and branded modals.
- Site identity, theme tokens, metadata, media handling, and sanitization helpers where applicable.
- Existing alert infrastructure for persistent importer problems.
- Existing migration runner and Node test conventions.

Create a separate `server_*` catalog and dedicated components. The tool directory's listing model, paid listing checkout, submissions, and featured ordering are not the server product's data model.

Use dedicated templates for the server experience. A small server settings/content editor controls copy, featured workloads, publication, and SEO; a general page-builder integration is not necessary for launch. Navigation and crawl settings must explicitly recognize the server area.

Before writing application code, read the installed Next.js documentation relevant to routing, request parameters, caching, revalidation, and metadata. Resolve behavior against the installed version and actual configuration. Do not assume that caching a page makes its price observations fresh.

## 3. Public information architecture

| Route | Purpose | Search indexing |
|---|---|---|
| `/servers` | Workload-oriented landing page and entry to finder | Yes |
| `/servers/vps` | VPS finder with useful default results | Base page only |
| `/servers/gpu` | GPU finder with usage controls | Base page only |
| `/servers/find` | Guided questionnaire | No |
| `/servers/compare` | Up to four offers and shared usage assumptions | No |
| `/servers/providers` | Approved, published providers | Yes |
| `/servers/providers/[slug]` | Provider explanation, strengths, limitations, plans | Yes |
| `/servers/plans/[providerSlug]/[planSlug]` | Stable plan details and regional offers | Yes when content is sufficient |
| `/servers/use-cases/[slug]` | Curated workload guide and matching catalog | Yes |
| `/servers/guides/[slug]` | Educational articles managed in server content | Yes |
| `/servers/methodology` | Matching, prices, sources, coverage, disclosures | Yes |

Use stable plan URLs rather than creating an indexed page for every short-lived GPU marketplace offer. Individual offers have opaque IDs and appear in results and comparison links. Expired offers remain understandable in an existing comparison without being presented as rentable.

## 4. Design specification

### Visual direction

Create a research workspace within the site's brand: generous spacing, restrained borders, strong numeric typography, clear cost breakdowns, and compact specification rows. Use the existing paper/ink/accent variables; introduce server-specific layout and component styles scoped to this area. Do not hard-code a conflicting palette or redesign unrelated pages.

The product's visual identity comes from workload selectors, budget controls, specification summaries, comparison matrices, and visible verification states. Avoid making the primary result a large logo with a generic description.

### Landing page

1. Headline: “Find a server for what you want to run.” Supporting text explains partner coverage.
2. Large search input with realistic supported examples and an explicit Search action.
3. Primary choices: “Help me choose” and “Choose specifications.”
4. Workload tiles: web app/API, n8n/automation, database, development server, AI inference, image generation, and GPU experimentation.
5. VPS/GPU entry cards explaining the difference in ordinary language.
6. Selected original guides, comparison explanation, and affiliate disclosure.

### Finder on desktop

- Compact header with VPS/GPU mode switch and search.
- Left filter column; center offer list; result count and explicit sorting above it.
- Applied filter chips, reset action, selected billing currency, and usage summary.
- List view is the default. Optional compact table view can follow after core usability is verified.
- Sticky comparison tray containing selected offer summaries and Compare action.
- Result rows show provider/plan, estimated cost, relevant hardware, region, management level, price verification, availability observation, fit reasons, cautions, and compare control.
- “View details” is the primary research action; “Visit provider” is a clearly identified affiliate action.

### Finder on mobile

- Single result column with a Filters button opening a branded drawer.
- Active filter count, Apply/Reset controls, visible usage assumptions, and stable scroll position.
- Comparison tray does not cover content or keyboard controls.
- Comparison table scrolls within its own labeled region; the entire page does not overflow horizontally.

### Guided finder

Ask one compact group of questions per step: workload, budget/currency, usage pattern, region, and management experience. Ask model/GPU requirements only in GPU mode. Show progress, Back, Skip optional questions, and an editable summary before results.

An “I don't know” answer is valid. Explain its effect and keep uncertainty visible. No invented traffic-to-RAM conversion or model-fit guarantee.

### Detail and comparison pages

Plan detail: overview, regional offers, calculator, specifications, billing terms, suitable uses, limitations, setup expectations, evidence/source links, and alternatives. Provider detail: original assessment, support/management expectations, regions, factual policies with sources, and current plans.

Comparison: shared usage controls at the top, two to four offer columns, grouped rows, differences-only toggle, sticky headings, and explicit unknown values. Show estimated total, amount due initially, commitment, renewal terms, storage, bandwidth, management, hardware, freshness, availability, and source links.

Mixed VPS/GPU comparisons may be displayed with category-specific sections, but no universal winner or price-performance score is calculated across those categories.

### Required UI states

Design loading, empty catalog, no matches, invalid query, incomplete billing, stale price, unknown availability, unavailable offer, expired comparison selection, provider disabled, and temporary service failure. Include keyboard navigation, focus visibility, semantic tables, accessible field labels, descriptive errors, and reduced-motion support. State changes must not rely on color alone.

## 5. Requirements, filters, and search without AI

### Common filters

Budget/currency, monthly or hourly budget basis, region/country, management level, billing commitment, availability status, interruptibility, and provider. Separate location preference from measured latency; country selection does not prove latency or regulatory suitability.

### VPS filters

Minimum vCPU/RAM/storage, storage type, CPU architecture, shared/dedicated vCPU allocation, operating system support, public IPv4 requirement, included transfer, backup availability/selection, root access, and relevant deployment capabilities.

### GPU filters

GPU model/family, minimum VRAM per GPU, GPU count, CPU/RAM/storage requirements, location, dedicated/shared GPU allocation, on-demand/interruptible billing, minimum usage, and workload-template support. Model compatibility is a sourced editorial field, not an automatic consequence of matching a GPU name.

### Deterministic search pipeline

1. Normalize whitespace, case, known unit spellings, and bounded query length.
2. Recognize provider/plan/GPU names, workload aliases, locations, currencies, budgets, and resource expressions.
3. Turn recognized values into a typed, validated requirement object.
4. Present visible editable chips and any unresolved terms.
5. Run parameterized database queries; use ordinary full-text matching for remaining words.

Examples:

- `VPS under $20/month 8 GB RAM Europe` -> VPS, USD monthly ceiling, minimum RAM, European region preference.
- `RTX 4090 under $1/hour` -> GPU family, USD hourly compute ceiling; clarify any all-in hourly estimate when needed.
- `n8n beginner` -> n8n preset, management guidance, follow-up questions; not an unsupported guarantee of managed n8n hosting.
- `under 20` -> ask for currency and billing basis before applying a hard price limit.

Disambiguate system RAM from GPU VRAM; do not assume `24 GB` means either without context. Define precedence: explicit visitor edits override preset defaults; contradictory constraints produce a correction prompt. Unsupported language remains a text query or prompts use of filters. Never silently apply guessed numeric requirements.

Use PostgreSQL full-text search and ordinary indexed filters initially. Introduce extensions or a separate search service only if measured relevance/performance needs justify them.

### Curated workload presets

Each preset stores a slug, version, description, supported category, suggested requirements, question definitions, compatibility caveats, source/review dates, and explanations. Suggested defaults remain editable. Distinguish minimum requirements from recommendations.

Initial presets: small app/API, n8n, development environment, database, GPU experimentation, image generation, and model inference. Fine-tuning/training guidance may launch as educational content until the relevant compatibility requirements have been reviewed.

## 6. Matching and comparison engine

Keep the engine a pure, typed domain module usable by public pages, APIs, admin previews, and tests.

### Eligibility before ordering

Apply published-provider/plan status and valid affiliate configuration first. Then enforce hard requirements, followed by preferences. A missing required fact is `unknown`, never `meets`. Return exact matches separately from uncertain alternatives.

Only offers with a calculable estimate in the selected budget basis/currency qualify as confirmed under-budget matches. Taxes may be excluded under an explicitly displayed, consistent pre-tax basis. Unknown required charges produce a partial estimate and exclude the offer from an all-in budget claim.

Explicit unavailable, expired, withdrawn, and price-expired offers are excluded from default matches. Fresh prices with unknown stock can appear with an availability warning unless the visitor requires recently observed availability. None of the catalog results reserve capacity.

### Default ordering

Use a documented, deterministic tuple rather than a mysterious numerical “best” score:

1. Exact eligibility group before uncertain alternatives.
2. Number of satisfied, explicitly selected soft preferences.
3. Complete cost estimate before partial estimate.
4. Estimated cost in the chosen basis, ascending.
5. Verification recency, then stable offer ID.

Fresh eligible offers are the default result set. Stale prices appear only when requested in a separate labeled group and never outrank fresh eligible offers. Visitors can select explicit cost or verification sorting. Optional dedicated/shared CPU preference does not imply measured performance.

Expose machine-readable reason codes and plain-language templates, such as `ram_requirement_met`, `backup_charge_added`, `self_managed`, `availability_unknown`, and `commitment_required`.

### Comparison contract

All compared offers use the same scenario: currency, hours, billing horizon, persistent storage, data transfer, backup choice, IPv4 choice, tax basis, and interruption tolerance. Retain source observations and scenario version in the response so every displayed total is explainable.

No-match responses identify binding constraints and offer user-selected relaxations. Never increase a budget, remove a location constraint, or substitute interruptible capacity without an explicit visitor action.

## 7. Billing and total-cost calculator

Represent money as PostgreSQL `NUMERIC` and use exact decimal arithmetic or scaled-integer arithmetic in the calculation module. Do not use unbounded binary floating-point arithmetic for bills. Keep provider-original values and round at provider billing boundaries and final display, not after every intermediate step.

The calculator accepts an offer and a scenario, returning line items, recurring estimate, initial payment, effective monthly cost where applicable, renewal terms, assumptions, unknown charges, excluded taxes, and estimate completeness.

Supported launch billing primitives:

- Hourly/second/minute compute with minimum duration, rounding increment, and per-session minimum where documented.
- Fixed monthly billing and provider-specific monthly caps.
- Prepaid introductory terms, commitment duration, renewal rates, and one-time setup fees.
- Storage by GB-time, including retained storage while compute is stopped.
- Included transfer allowances and supported overage tiers; ingress and egress separately when charged separately.
- IPv4, backups, licenses, and other modeled optional/required charges.
- Explicitly scoped promotion eligibility, expiry, and billing currency.

For hourly GPU rentals, distinguish whole-instance charges from per-GPU charges and apply GPU count exactly once. Store VRAM per device separately from aggregate VRAM: multiple devices do not automatically behave as one contiguous memory pool.

An estimate is the sum of applicable billing components, not a universal `hourly price * 730` formula. Default VPS scenario is a full billing month. GPU visitors choose active hours; a labeled 730-hour month is available as a comparison assumption, not a claim about every calendar month. If a provider bills started sessions separately, collect session count/durations or mark that part of the estimate incomplete.

For a prepaid offer, show both “effective monthly cost” and “pay X upfront for Y months.” Renewal and first-term costs must never be conflated. Discounts are not applied to visitors whose eligibility is unknown; show a conditional promotion instead.

Optional currency conversion uses a separately tracked exchange-rate source and timestamp. Until such an integration is configured, visitors compare in native currency or select same-currency offers. Missing/stale FX cannot silently satisfy a hard converted-currency budget.

Fixture-based examples must cover a monthly VPS, prepaid renewal, hourly capped VPS, per-GPU versus per-instance GPU rate, retained storage, transfer overage, session minimums, promotion expiry, unknown extra, and missing FX. Use synthetic fixtures clearly separated from actual public listings.

## 8. Data model

Table names below are proposed; final migrations follow the repository's next available numbering.

| Table | Responsibility |
|---|---|
| `server_settings` | Area publication, copy, defaults, methodology revision |
| `server_providers` | Slug, name, publication, editorial summary, approved affiliate status and destinations |
| `server_regions` | Normalized country/region identifiers and provider mappings |
| `server_gpu_models` | Canonical models, VRAM, variants, aliases; no invented benchmarks |
| `server_plans` | Stable provider product identity, category, normalized specifications and editorial content |
| `server_offers` | Source identity, plan, region, configuration, billing mode, lifecycle, current accepted observation pointers |
| `server_price_observations` | Append-only original rates, billing components, currency, provenance, timestamps, validation and completeness |
| `server_availability_observations` | Independent stock status, region/configuration scope, observed time, source |
| `server_promotions` | Eligibility, code, validity window, source, affected offers and terms |
| `server_workloads` | Versioned presets, questions, suggested requirements, evidence and publication |
| `server_content` | Guides and workload/provider comparison editorial sections, sanitized content and SEO |
| `server_sources` | Provider adapter type, fixed source locations, schedule, verification policy, credential reference |
| `server_import_runs` | Claim ownership, status, completeness, counts, retries, errors and timing |
| `server_import_candidates` | Staged additions/changes, validation results, review decisions |
| `server_overrides` | Field-level override, reason, author, expiry and underlying source observation |
| `server_audit_events` | Admin changes, publication, imports applied, override/review actions |
| `server_fx_observations` | Optional exchange-rate observations with source and timestamp |

Use typed columns for searchable identity/specifications, constrained enums and foreign keys, and versioned validated JSON for variable billing components and snapshots. Unknowns are nullable/explicit statuses; zero is a real zero. Preserve CPU architecture, allocation, GPU variant, units, and billing scope.

External offer keys are unique within a source. Marketplace inventory can produce multiple offers for one stable plan; deduplication must not collapse different host/configuration prices. Soft retirement preserves historical comparisons. A source deletion never cascades away billing evidence.

Indexes cover published status/category, provider/source key uniqueness, region, commonly filtered resources, current observation pointers, due jobs, and full-text documents. Add additional indexes from query plans rather than every possible filter combination.

New foreign keys and checks reject negative resource quantities, invalid billing intervals, invalid promotion windows, and contradictory GPU scopes. Separate editorial revision from observational updates so a price refresh cannot overwrite descriptions or reset publication.

## 9. Automatic pricing updates

### Integration policy

Prefer official APIs, then approved partner feeds, then permitted structured extraction from official pages. Every provider adapter requires an access/terms review, sample response fixtures, field mappings, supported billing features, rate limits, pagination rules, and an explicit completeness contract.

Provider integrations are selected from the actual affiliate list. Hetzner and Vast.ai are research examples, not promised launch partners. Affiliate approval does not automatically grant data redistribution rights or API access.

Manual entry and CSV import are first-class sources for providers without dependable integrations. They use the same validation and review path. Avoid a general arbitrary-URL scraper or administrator-supplied executable parsing code.

### Import lifecycle

1. A scheduler enqueues/claims due sources; a manual “Run now” enqueues the same job type.
2. Claim a bounded batch with leases, unique run identities, and retry/backoff handling.
3. Fetch provider data outside long-lived database transactions, with timeouts and response-size limits.
4. Validate the response schema, all pages, units, currency, price scope, and source identity.
5. Normalize into staging candidates and calculate changes against the accepted catalog.
6. Quarantine anomalies and new products for review; auto-apply safe changes to already mapped offers according to source policy.
7. In a short transaction, append accepted observations, update current pointers, and record audit/provenance.
8. Invalidate affected public catalog caches, update run status, and release the claim.

Use ownership/fencing checks when committing so an expired worker cannot overwrite a newer run. Importing the same source observation twice is idempotent. Partial pagination, parse failure, timeout, and an unexpected empty response never retire all current offers.

An HTTP success is not a verified price. Track fetched, parsed, accepted, source-effective, and reviewed times separately. Acceptance or an explicit manual verification advances freshness; opening an admin page does not.

### Change review defaults

- New providers, new plans, changed hardware, currency changes, billing-scope changes, and missing required fields require review.
- For mapped offers, source-validated rate changes within a configurable initial 20% relative threshold can auto-apply; larger changes enter review. Zero-price transitions always require review.
- Promotion changes require eligibility/expiry validation; do not replace regular rates with a conditional promotion.
- Quarantined new observations do not refresh the old accepted price's freshness.
- Manual field overrides require a reason and optional expiry; imports still record source observations and show conflicts. On expiry, fall back to the latest valid source observation, not an arbitrary overwritten value.
- Missing offers can be retired only after two complete successful catalog snapshots, or an explicit authoritative unavailable/removed signal. Marketplace adapters may apply shorter availability expiry appropriate to offer volatility.

### Initial scheduling and freshness policies

These are configurable defaults, pending provider access and rate-limit validation:

| Source/data | Refresh target | Freshness behavior |
|---|---|---|
| VPS API/feed price | Every 24 hours | Fresh through 48 hours; stale thereafter; exclude as expired after 7 days |
| GPU marketplace price | Every 15 minutes | Fresh through 30 minutes; stale thereafter; exclude after 2 hours |
| GPU availability | Every 5–15 minutes if supported | “Observed available” only within 15 minutes; then unknown unless refreshed |
| Manual price | Review due every 7 days | Fresh through 7 days; stale through 14 days; expired afterward |
| FX, if enabled | Daily | Use for budget qualification only within its configured freshness window |

Compute freshness at request/calculation time from timestamps, not only during a scheduled sweep. Price and availability have independent timestamps and states. A fresh price is not a stock guarantee. Provider-specific shorter policies override these defaults where necessary.

### Operations

The scheduled job is a dedicated authenticated POST endpoint with bounded work, not a timer started inside a web request or an unrelated email job. Large integrations can use a separate worker entry point later while keeping the same queue and domain modules. Scheduler installation and a successful unattended run are launch requirements; adding a route alone is insufficient.

Respect provider rate limits, honor retry guidance, use exponential backoff with jitter, and show retry dates. Alert on repeated failures, overdue successful runs, and unexpected catalog shrinkage; deduplicate repeated alerts. Record structured metrics without tokens or sensitive payloads.

Keep normalized change history; retain redacted raw snapshots only where permitted and for a bounded period. Proposed initial retention: 30 days for redacted raw snapshots, 90 days for run diagnostics, and daily aggregates for older price history. Refine before activation based on volume and source terms.

## 10. Dedicated admin panel

Entry: `/console/servers`, with its own navigation and operational summary.

| Screen | Main actions |
|---|---|
| Overview | Publication status, catalog counts, stale data, failed sources, pending changes |
| Providers | Affiliate approval, destination validation, editorial details, publish/archive |
| Plans and offers | Resource fields, regions, billing, sources, draft preview, publish/retire |
| Pricing editor | Line items, first-term/renewal/upfront terms, promotions, scenario preview |
| Sources | Adapter selection, source mapping, credential reference, schedule, run/pause |
| Import review | Before/after diff, anomalies, approve/reject, mapping corrections |
| Workloads | Presets, questions, recommendations, explanations, publication |
| Content | Guides, provider assessments, landing copy, metadata, methodology |
| Health and history | Import timeline, accepted observations, audit events, manual-verification queue |
| Settings | Area publication, defaults, freshness rules, disclosures and retention |

All admin endpoints enforce authentication server-side; hidden buttons are not access control. Reuse current owner/admin boundaries. Make credential/source-destination configuration and area-wide destructive settings owner-only; ordinary catalog editing follows current admin access. Do not introduce an elaborate new role system solely for this feature.

Support draft -> published -> archived editorial lifecycle, plus pending review on imported candidates. Publishing requires approved partner configuration, a valid destination, minimum specifications, a source, valid price information or an explicit unpriced status, and reviewed editorial fields. Unpriced plans can be informational but cannot qualify for price-ranked results.

Use optimistic concurrency/version checks to prevent accidental overwrite. Bulk import offers dry-run validation and row-level errors before application. Destructive bulk actions require a concrete summary and confirmation inside the product. Manual verification records who checked which source and when; an unsourced checkbox cannot refresh prices.

Preview uses the same calculator/matching modules as public pages and identifies draft data. Include a publish preflight listing incomplete charges, expired promotions, missing affiliate configuration, and stale observations.

## 11. API and module boundaries

Proposed public endpoints:

- `GET /api/servers/offers`: normalized filters, pagination, sorting, result/facet counts, reasons and freshness.
- `POST /api/servers/estimate`: bounded scenario and offer IDs; returns explainable line items.
- `POST /api/servers/compare`: up to four validated offer IDs and one common scenario.
- `GET /api/servers/workloads`: published presets and question definitions.
- `GET /servers/go/[offerId]`: controlled redirect to a configured affiliate destination.

Admin APIs live under `/api/console/servers/*`. Pricing schedules use `POST /api/cron/server-pricing`. Public server-rendered pages can call domain functions directly rather than making internal HTTP requests.

Suggested implementation files:

| Area | Proposed location |
|---|---|
| Types and validation | `src/lib/servers/types.ts`, `schemas.ts` |
| Catalog/database queries | `src/lib/servers/catalog.ts` |
| Phrase parsing and preset resolution | `src/lib/servers/search.ts`, `workloads.ts` |
| Cost and matching | `src/lib/servers/pricing.ts`, `matching.ts` |
| Comparisons and freshness | `src/lib/servers/comparison.ts`, `freshness.ts` |
| Import orchestration | `src/lib/servers/imports.ts` |
| Provider-specific adapters | `src/lib/servers/adapters/` |
| Editorial/publication/affiliate handling | `src/lib/servers/content.ts`, `publication.ts`, `affiliate.ts` |
| Public components | `src/components/servers/` |
| Console components | `src/components/servers/admin/` |
| Public routes | `src/app/servers/` |
| Console routes | `src/app/console/(protected)/servers/` |
| Migrations/tests | `scripts/migrations/`, `test/server*.test.*` |

Keep pricing, matching, and adapter normalization separate from rendering. Browser input is never a trusted price, source URL, SQL fragment, affiliate URL, or publication flag.

## 12. Security, performance, and consistency

- Validate query length, number of filters, numeric ranges, comparison size, and pagination limits; use parameterized SQL and fixed sort mappings.
- Authenticate cron separately from admins; prevent CSRF on cookie-authenticated mutations using project conventions and origin validation.
- Store integration credentials using a suitable existing secret mechanism or server environment references; never expose them through admin read APIs, browser bundles, logs, or committed fixtures.
- Allowlist provider source/destination hosts. Import fetching must reject local/private network destinations and unsafe redirects, and validate resolved addresses to prevent SSRF.
- Affiliate redirects resolve an existing offer/server configuration, accept no arbitrary destination, use appropriate sponsored links, and block disabled destinations. Never preserve untrusted destination query parameters.
- Sanitize rich content and validate media URLs. Limit upload/import size; protect CSV export against spreadsheet formula injection.
- Apply request throttling to public estimate/search endpoints using a deployment-appropriate mechanism; a process-local counter is not a reliable shared limit.
- Fetch provider APIs only in background jobs. Cache editorial content separately from short-lived offers; ensure cached result lifetime cannot outlive the applicable price/availability expiry. Recalculate freshness even when using cached observations.
- Return catalog/scenario versions and generation time for estimates. Re-estimate when selections or the accepted catalog change, with a visible “price updated” message when relevant.
- Fetch bounded result pages and facet counts. The initial target is 25 offers per page; avoid loading the whole catalog into the browser.
- Initial performance goal: catalog API p95 under 500 ms for 10,000 synthetic offers on a documented test environment; record environment and separate cached/uncached measurements. Treat this as an engineering target, not a launch marketing claim.

## 13. SEO and editorial plan

Server-render landing/category/provider/plan/guide content, with unique titles, descriptions, canonicals, headings, breadcrumbs, internal links, and accurate publication timestamps. Add only published, substantive pages to the sitemap. Price-only imports must not falsely imply an editorial review occurred.

For launch, keep interactive filters and comparison selections in URL fragments with a versioned, validated state format. This permits sharing without generating an indexable URL for every combination. Category defaults and curated workload pages render useful content independently of fragments. Support browser back/forward and hydration without losing state. Do not put private data in shared state.

Use selected editorial landing pages for useful intents, not automatic pages for every RAM/region/budget permutation. `/servers/find` and `/servers/compare` have noindex metadata and stay out of the sitemap. Draft, disabled, and missing resources must not return misleading published content.

Use factual structured data only where applicable, such as breadcrumbs and articles. Do not invent reviews/aggregate ratings or promise product rich-result eligibility. Mark affiliate outbound links sponsored and display the coverage/disclosure near buying actions.

Initial editorial set: VPS versus GPU server, managed versus self-managed VPS, real VPS costs, GPU rental billing and retained storage, choosing a server for n8n, and GPU VRAM basics. Link each to the relevant preset and actual published offers.

## 14. Verification and acceptance criteria

Focus automated checks on domain correctness, import failure modes, authorization, and the principal user journeys rather than duplicating markup in tests.

### Domain and database checks

- Exact billing fixtures for all launch primitives; budgets use the same totals displayed in results.
- Unknown required cost never becomes zero or qualifies as a confirmed all-in match.
- Currency conversion, commitment, promotion expiry, GPU multiplication, and VRAM semantics are correct.
- Search/parser conflicts and ambiguous units remain visible; SQL inputs cannot alter queries.
- Matching is stable, explanations correspond to actual rules, and commissions cannot change ordering.
- Constraints, migrations, idempotent upserts, historical observations, and override expiry behave correctly.

### Import checks

- Recorded provider-response fixtures normalize correctly without live credentials in routine tests.
- Pagination failure, invalid schema, unexpected empty response, rate limiting, worker crash, overlapping runs, and stale leases cannot corrupt the catalog.
- Failed/rejected observations do not refresh prices; partial snapshots do not retire offers.
- New/abnormal changes enter review; ordinary accepted updates invalidate the correct caches.
- A scheduled test integration completes unattended and failure creates a deduplicated console alert.

### User and admin journeys

- A beginner completes a preset and understands management level, cost assumptions, and uncertainty.
- A technical visitor applies VPS and GPU filters, edits parsed chips, and shares/restores state.
- Two to four offers compare with identical assumptions; expired offers and changed prices are explained.
- Admin creates a provider/plan/offer, previews a bill, publishes, reviews an import diff, overrides a field, and retires an offer.
- Anonymous users cannot access admin data or trigger an import; non-owner admins cannot change owner-only configuration.
- Keyboard/mobile journeys work; loading, error, empty and stale states are usable.

Run repository lint, typecheck, relevant automated tests, and a production build. Check sitemap/metadata and unpublished routes, then perform targeted browser verification at mobile and desktop sizes. Re-run broader checks only when new failures or changes justify them.

## 15. Implementation sequence and deliverables

| Phase | Deliverables | Completion gate |
|---|---|---|
| 0. Partner/data audit | Actual affiliate list, source/terms matrix, currencies, billing examples, eligible launch adapters | Every proposed launch partner has a known ingestion path; no unsupported automation promise |
| 1. Design and contracts | Desktop/mobile layouts, interaction states, typed requirements/scenarios, calculator fixtures, publication rules | Representative beginner and advanced journeys are fully specified; sample comparisons are explainable |
| 2. Catalog/admin foundation | Additive migrations, providers/plans/offers editor, manual/CSV import, audit and draft preview | Real sourced data can be validated, previewed and published through the console |
| 3. Comparison engine | Exact billing, hard filters, preferences, deterministic search, workloads, freshness | Domain and database correctness checks pass with documented examples |
| 4. Public experience | Landing, finders, details, guided flow, comparison, affiliate redirects, responsive design | End-to-end buying research works using the manually verified catalog |
| 5. Automated sources | First validated VPS adapter and GPU adapter if partner access permits, staging/review, scheduler, retries and alerts | Unattended successful and failed-run paths verified; stale data degrades correctly |
| 6. Editorial/SEO and launch | Original content, navigation, metadata/sitemap, access checks, production build and browser checks | All launch gates pass; publish only validated partners and clearly label manual sources |

Phases 2–4 can be developed against verified manual data while provider integration details are resolved. Automatic updates are enabled source by source; the public catalog must not falsely describe all providers as automatically updated.

Use additive migrations and an area-wide disabled/draft switch during development. Enable the server area only after the launch preflight. If an adapter misbehaves, pause that source, retain observations, and let freshness rules remove expired offers. If a public defect occurs, disable the server area without disrupting the tools directory or CRM. Schema rollback is not the normal emergency action.

## 16. Inputs and decisions before implementation

Already decided: no AI, VPS/GPU launch scope, separate finder/admin, existing application stack, affiliate-only published providers, deterministic matching, source-aware estimates, and dedicated public design.

Needed from the business:

- Provider names and affiliate/referral links, including approval status.
- Any existing partner feeds/API access and permitted data-use documentation. Credentials are configured securely, not pasted into the plan.
- Initial audience emphasis: beginner self-hosting, GPU experimentation, or both; default plan supports both with distinct entry points.
- Preferred display currency/regions. Default behavior can use provider-native currency until a verified conversion source is configured.
- Reviewed editorial assessments and supported workload requirements, especially model-specific claims.

These inputs block final partner population and corresponding live adapters, not the independent catalog, design, calculator, and admin foundation. Final delivery estimates follow the source audit because adapter access and billing complexity are the largest unknowns.

## 17. Research references

- [Server Hunter](https://www.serverhunter.com/about/): reference for detailed server discovery and automated catalog maintenance.
- [VPSBenchmarks screener](https://www.vpsbenchmarks.com/screener): reference for specification/performance comparison and explaining evidence.
- [ComputePrices](https://computeprices.com/): reference for GPU comparison and visible price freshness.
- [Hetzner Cloud API](https://docs.hetzner.cloud/reference/cloud): example provider API; validate actual access/schema before implementing.
- [Vast.ai pricing](https://docs.vast.ai/guides/pricing) and [developer API](https://vast.ai/developers/api): example of changing marketplace offers and separate compute/storage/transfer billing.
- [Google faceted navigation guidance](https://developers.google.com/crawling/docs/faceted-navigation): basis for controlling filter URL crawl expansion.
- [Google spam policies](https://developers.google.com/search/docs/essentials/spam-policies): affiliate pages need original value.
- [Google affiliate link guidance](https://developers.google.com/search/blog/2021/07/link-tagging-and-link-spam-update): sponsored qualification of affiliate links.

References illustrate implementation constraints and patterns; they do not establish affiliate relationships, data redistribution rights, or pricing guarantees.
