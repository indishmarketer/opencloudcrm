# Server directory administration

The directory uses **providers → products** and manual pricing. Automatic price fetching, feed connections, mappings, scheduled imports and their review screens have been removed. Historical migrations and database records are retained for upgrade safety; they are not an active integration. Migration 244 cancels outstanding work, disables sources, removes the pricing trigger and resolves old pricing alerts.

## Console

Open `/console/servers`. Add a provider or open an existing provider to see its products. Each provider and product has its own editing page, rather than a cramped modal. The writing area uses the same blog canvas as the blog editor. Optional specifications, image gallery, FAQs and page-address fields are grouped in clearly labeled expandable sections.

Enter pricing directly inside a product: amount, currency, billing period, renewal, upfront payment, commitment, terms, reference and checked date. Missing values remain unknown. No API connection is required. Providers have one chosen visitor destination URL and a separate optional reference for logo retrieval. Logo upload, media-library selection and URL fetching remain supported.

Use **Directory page** for the public heading, introduction, optional information sections and FAQs. **Search settings** controls optional AI interpretation and its limits. There is no Advanced dashboard, regional-offer tab or reload panel.

## Public browsing

The main directory shows categories, then provider cards, then all matching products. Searching switches to specific product results. Provider pages group their products by category and link to other listed providers. Visitors can select up to four products across different pages; the comparison tray keeps the shortlist in browser session storage. Comparison uses the current published catalog and excludes unpublished records.

Only published providers with approval and a chosen destination are public. Product publication and pricing are separate: a product with no price is browsable but cannot match a hard budget. Budget matching requires the matching currency/period and a manual price checked within seven days. Articles are sanitized on save and render. Database triggers update the compact published search catalog transactionally.

Search indexing remains disabled until separately approved. Server pages are excluded from robots access, sitemap and site search.

## MCP

Both remote and local transports expose provider/product editing, full editorial content, manual pricing, logo fetching, page content, history, search previews and search settings. Read `server_catalog_schema` before writing. Send full records with current versions. Only owner-issued tokens can change destinations, approval or AI settings. Retired pricing-connection tools are no longer registered.

## Optional AI assistance

Native matching runs first. Unresolved language can immediately use a protected catalog-only AI path. At most twelve compact published summaries are sent, never articles, drafts or affiliate destinations. Returned IDs and requirements are revalidated against the current catalog. AI has no web tools.

AI is disabled until dedicated `SERVER_SEARCH_GEMINI_KEY` / `SERVER_SEARCH_OPENROUTER_KEY` credentials, a selected model, Turnstile and trusted ingress are configured. OpenRouter models must use pinned `:free` IDs. Gemini billing depends on the chosen project and model; provider-side caps are necessary. Set `SERVER_SEARCH_TRUSTED_PROXY=true` only after restricting origin ingress to trusted Cloudflare traffic.

Turnstile action/hostname validation, one-use tokens, session/network limits, atomic global daily quotas, concurrency limits, provider cooldowns, duplicate-query leases and result caches protect credits. Defaults: 100 upstream attempts/day globally, 15 searches/day per session, 3/minute per session and five concurrent jobs. Each attempt counts, including provider fallback. Native browsing remains available when AI is off or unavailable.

Published product snapshots currently have a 2,000-product ceiling; larger catalogs require SQL retrieval tuning.