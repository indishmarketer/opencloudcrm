> The primary directory now uses editorial products and optional manual pricing. Regional offers and automated imports below are retained as advanced features. Migration 242 pauses existing import sources without deleting their configuration; migration 243 installs protected search state. Existing provider/product IDs and draft statuses are preserved.

## Daily workflow

Open a provider in `/console/servers`, add or edit its products, and fill in the overview, full article, images, specifications and optional manual price. Missing specifications and prices stay unknown. Publish only an approved provider with your chosen destination, then publish its products. A product does not need a regional offer or price to appear. Exact budget matching requires a matching currency/period and a manual price checked within seven days. Read the commitment, upfront payment and terms; a base price is not an all-in quote.

The public `/servers` directory renders initial product cards on the server. VPS, GPU and cloud application hosting categories, product pages, galleries, FAQs and simple product comparison share the same catalog. `/servers/visit/[productId]` rechecks publication and partner approval before using the chosen destination. The old `/servers/go/[offerId]` remains for existing regional-offer links. Public discovery remains disabled.

Provider and product records now have `content`: `summary`, `article_html`, `gallery` (URL and alt text), `faqs`, `tags`, and nullable `manual_price`. Price fields are `amount`, `currency`, `period`, `renewal`, `upfront`, `commitment_months`, `terms`, `source_url`, and `checked_at`; null means unknown. Rich articles are sanitized on save and render. Database triggers maintain compact published search documents transactionally, invalidate their shared catalog version, and remove products immediately on unpublish.

## Optional search assistance

Native matching handles names, aliases, provider scope, categories, hardware, currencies and budgets first. Unresolved language immediately enters the optional protected AI path. A bounded shortlist of at most twelve compact published records is ranked from the local search documents. Full articles, images, drafts, affiliate destinations and internal notes are not sent. Model responses contain candidate IDs and structured requirements, which are checked against the current catalog after the response. Unknown IDs, dropped numeric requirements and unsupported currency/budget combinations fail closed. There are no browsing or web-search tools.

The console's Advanced settings → AI search and limits screen selects configured Gemini/OpenRouter text models and quotas. Gemini must be configured with a free-tier eligible project/model; the application cannot turn a billed Google project into a free project. OpenRouter only accepts pinned `:free` model IDs and disables provider fallbacks. Neither service is assumed to have unlimited availability. Dedicated `SERVER_SEARCH_GEMINI_KEY` / `SERVER_SEARCH_OPENROUTER_KEY` values stay in runtime configuration. Existing general-purpose image/AI keys are not reused automatically.

AI remains disabled unless Turnstile, a model/key, and `SERVER_SEARCH_TRUSTED_PROXY=true` are configured. Set the proxy flag only after restricting origin ingress to trusted Cloudflare traffic; a forwarded header by itself is not proof of network identity. Verification requires successful Siteverify with the expected hostname and `server-search` action. Token hashes are redeemed atomically. Anonymous session limits, network limits, global concurrency, UTC daily upstream-call quotas, duplicate-query leases and versioned result caches live in shared PostgreSQL storage. Each provider attempt consumes quota, including retries; at most two attempts fit a five-second model stage. Native browsing does not require an AI challenge. Expired cache/session/token records are cleaned during admitted search activity. Logs and UI never return key values.

Defaults are 100 upstream calls/day globally, 15 AI searches/day per session, 3/minute per session, 15 network attempts/minute, 100/day per network, and 5 concurrent upstream jobs. Providers cool down after quota failures. Exhausted quotas and failed verification make no model call. Native search stays usable. Production budgets also need provider-side caps. Public search receives Turnstile verification; authenticated MCP preview deliberately uses native public search only and consumes no model credits.

MCP adds `get_server_search_settings`, `save_server_search_settings` (owner only), and `preview_server_directory_search`. Existing provider/plan save tools accept the full `content` object. Call `server_catalog_schema` for field definitions and preserve versions on edits. The equivalent API routes are `/api/v1/servers/search-settings` and `/api/v1/servers/search-preview`. Refresh the MCP client's tool list after this release.

Initial directory snapshots are bounded to 2,000 published products; larger catalogs need SQL retrieval/pagination tuning before raising that ceiling. Cache/result IDs are revalidated against publication and pricing constraints. AI relevance does not establish software compatibility or benchmarked performance.

# Server catalog administration

The manual catalog is at `/console/servers`, available from **Content & Products → Server finder**. It feeds the public finder at `/servers`, with dedicated VPS/GPU pages, guided selection, scenario estimates, and comparisons. Scheduled JSON provider connections, mappings, review, and run history are at `/console/servers/imports`; see [pricing import setup](server-pricing-imports.md). CSV import is not implemented.

## Installation

Apply database migrations using the application's normal release process. For a configured development database:

```sh
npm run migrate:status
npm run migrate
```

Migration `238_server_catalog.sql` adds independent provider, plan, regional-offer, price-observation, and audit tables. It does not alter tool listings or seed affiliate providers. The admin interface explains when the database migration has not been installed.

Migration `239_server_pricing_imports.sql` adds scheduled connections, import jobs, mappings, review candidates, alert episodes, and import observation deadlines. Apply it before using pricing imports.

Migration `240_server_catalog_content.sql` adds provider logos, alternate plan search terms, and revision history for finder page content.

## Manual workflow

1. Add a provider. Enter a name and one **URL**: the exact referral, affiliate, or other HTTPS destination you want visitors to use. The slug is generated automatically. Choose an optional logo from the media library. Leave the record as a draft until approval is confirmed.
2. Use **Add plan** beside the provider. A hosting company can have separate KVM 1, KVM 2, VPS, and GPU plans. Enter known hardware specifications and optional comma-separated alternate names such as `KVM2, KVM 2`. Unknown specifications can remain blank in drafts.
3. Use **Add offer** beside a plan. Record the region, original currency, hourly/monthly base rate, and whether the base rate applies to the whole instance or each GPU.
4. Expand additional charges for upfront payments, commitments, renewals, caps, setup fees, storage, transfer, IPv4, and backups. Blank amounts are unknown; enter zero only when a charge is confirmed free.
5. Add the official pricing source. To verify the price, check the verification box and explain what you checked. The system records the current time and administrator identity.
6. Use **History** to review activity and recorded billing observations. Edit the status to **Archived** to retire a record while retaining its history.

Providers, plans, and offers can be edited independently. A saved plan cannot move between providers, and a saved offer cannot move between plans. Create another record when the underlying product relationship changes.

## Publication and permissions

- Drafts do not need affiliate approval or complete hardware information.
- Only the owner can change affiliate approval or affiliate destinations. Other authenticated console administrators can maintain ordinary catalog fields.
- Publishing a provider requires its chosen destination URL and an approved relationship. The destination is not inferred from a provider website or replaced by an importer.
- Publishing a plan requires a published provider and CPU, RAM, and storage specifications. GPU plans also require model, GPU count, and VRAM per GPU.
- Publishing an offer requires a published parent plan/provider, a base price, and a fresh source observation (seven days for manual pricing, or the imported observation’s recorded deadline). Partial billing remains visibly labeled.
- Public queries check offer and parent publication, affiliate approval, current price observations, availability, and freshness on every request. Drafts, archived records, unavailable offers, and expired prices stay out of public results and comparisons.

Manual prices are fresh for seven days, stale through fourteen days, and expired afterward. Availability has its own observation timestamp and is never implied by price verification. Saving unchanged editorial details preserves the old verification timestamp. Changing a price or source creates an unverified observation unless it is explicitly reverified.

Manual price changes or verification automatically pause automatic updates on that offer’s mapping. Other offers keep importing. Restore the mapping’s automatic-update opt-in explicitly after reviewing the manual change. Imports append price history; they never publish providers, plans, or offers, change affiliate destinations, or overwrite catalog hardware.

Do not mark billing complete while applicable charges remain unknown. Rates are recorded exactly to six decimal places. Complex provider terms should be described in billing notes and kept partial; they cannot qualify as confirmed under-budget matches.

## Public finder

- `/servers`, `/servers/vps`, and `/servers/gpu`: published offers, deterministic phrase search, requirements, usage assumptions, and pagination.
- `/servers/find`: three-step guided selection with editable starting requirements.
- `/servers/compare`: up to four current eligible offers, one common scenario, billing breakdowns, and a differences-only view.
- `/servers/providers/[slug]` and `/servers/plans/[providerSlug]/[planSlug]`: published provider/plan details and regional prices.
- `/servers/methodology`: partner coverage, eligibility, calculation rules, limitations, and affiliate disclosure.

Search and comparison state lives in a validated, versioned URL fragment. Shared links resolve against current catalog data; they do not freeze a quote.

The entire `/servers` area is currently a direct-link preview while its design is reviewed. All related pages carry noindex metadata and an `X-Robots-Tag` exclusion header; robots.txt blocks the directory, the sitemap excludes it, and site search and default navigation do not promote it. `src/lib/serverDirectoryVisibility.ts` controls public discovery. Keep discovery disabled until the owner approves the design. The finder uses the existing website header, a shared illustrated background, a centered search, and filters that open on request.

The hero uses a rounded cover aligned with the result area. **Help me choose** opens guided questions; the search accepts known plan names, provider names, alternate search terms and supported specifications. `KVM2`, `KVM 2`, and `kvm-2` match the same plan without also matching `KVM20`. Names do not imply hardware: each plan's recorded specifications still determine eligibility.

## Page content and logos

Open `/console/servers/content` to edit the heading, description, FAQs, and provider-logo visibility. Saves require the current version and keep revision history. Only actual uploaded logos from approved, published providers with eligible offers are shown. With enough logos the strip scrolls slowly, pauses on hover/focus, and honors reduced-motion preferences. Empty catalogs display no invented partner logos. Logo images are separate media assets, not additional visitor destination URLs.

The provider editor has three logo options: **Upload logo**, **Choose from media library**, and **Fetch logo**. An optional `reference_url` is saved for research; it never replaces the chosen visitor `url`. Fetching accepts a public HTTPS website or a direct PNG/JPEG/WEBP/GIF image URL. Website discovery reuses the directory's real-logo lookup. Downloads use the existing bounded public-network image fetcher, validate image bytes, and store normalized images in the media library under `servers/logos`. The preview changes immediately, but saving the provider is a separate action. A failed import preserves the previous logo. Imported media remains available in the library if an edit is canceled. Migration `241_server_provider_logo_reference.sql` adds the research reference.

`fetch_server_provider_logo` exposes the same import through MCP and requires `servers:write`. It returns the stored asset URL without changing a provider. After reviewing it, save `logo_url` and `reference_url` with `save_server_provider`. Existing media MCP tools support local uploads and library selection. `POST /api/v1/servers/logo` accepts JSON `{ reference_url, name? }` for fetching, or multipart `file` and optional `name` for upload; console and MCP use the same handler.

## MCP and API access

Both `/api/mcp` (remote) and `scripts/mcp/stdio.mjs` (local) expose the same server tools. Use an existing full-access token or grant `servers:read` and `servers:write` in the API-token console. Read-only tokens cannot write. Only owner-issued tokens may change provider destinations, approval, pricing connections, or offer mappings. Token changes are attributed in audit history.

Start with `server_catalog_schema` to read the current field definitions. Available tools are `list_server_catalog`, `save_server_provider`, `save_server_plan`, `save_server_offer`, `get_server_record_history`, `get_server_pricing_imports`, `save_server_pricing_connection`, `save_server_offer_mapping`, `queue_server_pricing_import`, `review_server_price`, `get_server_finder_content`, and `save_server_finder_content`. Writes use full records and current versions. Archive records using their status. Existing `list_media_images` and `upload_media_image` tools manage logo assets; set the resulting image URL as `logo_url`.

The authenticated API mirrors these controls at `/api/v1/servers`: GET catalog; POST `/{providers|plans|offers}`; PUT `/{entity}/{id}`; GET `/{entity}/{id}` for history; GET/POST `/imports`; GET/PUT `/content`; GET `/schema`. The console uses the same handlers and validation. Provider input has one destination field, `url`; there are no separate website and affiliate destination inputs. Official pricing-source URLs remain evidence for price verification and do not replace the visitor destination.

The public endpoints are `GET /api/servers/offers?filters=<JSON>` and `POST /api/servers/compare` with `{ ids, filters }`. They validate bounded inputs, return no-store responses, and reuse the application's database-backed rate limiter. Public projections exclude administrator identities, internal source notes, audit history, and affiliate destinations. `/servers/go/[offerId]` rechecks eligibility and redirects only to the stored approved affiliate destination; visitor-supplied destinations are ignored.

The finder returns 25 offers per page. Matching and exact-decimal cost ordering run on the server; the browser receives only the current result page and catalog facets. The current catalog query reads eligible candidate offers on the server, so very large catalogs may require further SQL filtering/index tuning after measurement. No external search service, AI model, currency conversion, or automated scraping is used.

## Recording costs for the calculator

- Base rates and hourly compute caps use the selected per-instance/per-GPU scope. GPU count multiplies those rates once. Additional charge fields apply to the whole instance.
- Include mandatory base charges in the base amount. The IPv4 and backup fields represent selectable extras.
- The upfront amount is the base compute payment before setup and selected extras, using the same scope as the base rate. A monthly commitment with a known upfront payment is amortized across its recorded number of months. The calculator also shows the full upfront amount plus first-month selected extras and setup. Keep complex reservations partial.
- Monthly estimates include one-time setup once. Recurring equivalents exclude setup. The hourly budget basis applies to compute alone, with extras separately identified; fixed monthly plans have no fabricated hourly equivalent. A monthly billing period alone does not establish payment timing: upfront payment remains unknown unless the corresponding committed base payment is recorded.
- Extra storage is beyond the included plan capacity and is retained for a full month. Transfer uses the recorded included allowance and a simple per-GB overage rate. Tiered/direction-specific rates and billing/session minimums are not modeled; keep those offers partial and explain them in notes.
- The default scenario assumes 730 billable hours; visitors can choose 1–744. Provider minimums, tax treatment, promotion eligibility, and checkout rounding still need verification. Different currencies remain separate and are never ranked by pretending their numeric amounts are equivalent.

Fresh prices are eligible by default. Imported prices use the freshness and expiry policy captured with their observation. Visitors can explicitly include stale prices, which sort behind fresh prices and cannot qualify as confirmed budget matches. An availability observation lasts fifteen minutes before becoming unknown. The finder and comparison refresh while visible every minute; the server evaluates freshness again on each request.

Concurrent edits return a conflict instead of overwriting newer work. Close the editor, reload the catalog, and reopen the record to review the current values before saving again.

## Verification

```sh
node --experimental-strip-types --loader ./test/alias-loader.mjs --test test/serverSchemas.test.mjs test/serverCatalog.test.mjs test/serverFinder.test.mjs test/serverPublicCatalog.test.mjs
```

The database tests use an isolated in-memory PostgreSQL engine through the development-only PGlite dependency. They apply the actual migration and exercise manual CRUD, transaction rollback, publication checks, concurrency versions, exact price history, public data isolation, rate-limited API requests, and redirect eligibility without connecting to the application database. Pure tests cover calculator arithmetic, GPU scopes, commitments, unknown charges, freshness, requirements, deterministic phrase parsing, currencies, pagination, and shared-state validation.
