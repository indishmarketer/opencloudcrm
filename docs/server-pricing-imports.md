# Scheduled server pricing imports

The owner configures connections at `/console/servers/imports`. Console administrators can approve or reject proposals. Manual catalog editing continues at `/console/servers`.

## Connect a provider

1. Apply migration `239_server_pricing_imports.sql` after `238_server_catalog.sql` using the normal migration process.
2. Create the provider, plan, and regional offer manually. Affiliate approval and publication remain separate decisions.
3. Add a pricing connection and leave it paused. Enter the provider’s permitted HTTPS JSON endpoint and public pricing page. Choose normalized JSON or configure field paths for a base-rate JSON API.
4. For authentication, configure a server environment variable such as `SERVER_PRICING_EXAMPLE_TOKEN`. Enter only its name in the console; choose Bearer or X-API-Key authentication. Secrets are not stored in catalog tables or returned to the browser.
5. Queue a preview. The scheduled worker fetches it even while paused. Inspect run history and review proposals; previews cannot modify prices.
6. Map each external ID to an existing offer belonging to that provider. One catalog offer can have one import mapping. Mapping changes invalidate pending proposals and queued work; fetch again afterward.
7. Enable scheduled imports. Keep automatic updates off initially, run an import, and review the current/incoming pricing and reasons before approving with a note.
8. Optionally enable automatic acceptance on both the connection and individual mappings after validating several imports.

When supplying the affiliate provider list, include the provider name, official pricing page, API/feed documentation, available regions/products, stable external IDs, authentication method, polling limits, and permitted reuse terms. Affiliate URLs stay in provider records; changing a feed never changes affiliate destinations. Providers without suitable JSON feeds can remain fully manual until a dedicated adapter is added.

## Connectors

Both connectors require a complete, nonempty snapshot with at most 1,000 unique external IDs, JSON content, and a response of at most 2 MB. Requests have a bounded timeout, DNS/IP validation and pinned resolution, and do not follow redirects. Only public HTTPS on port 443 is accepted. Credentials belong in headers. HTML scraping, pagination, arbitrary scripts, and automatic provider discovery are not supported.

**Mapped JSON** supports dot-separated paths for the items array, external ID, base price, and optional currency. Configure hour/month and instance/per-GPU scope. Provide a `true` completeness flag or explicitly verify that the endpoint returns a single complete page. Known next-page markers are rejected. Mapped feeds preserve unknown extras as unknown, mark billing partial, and always require review because hardware identity is absent. They do not merge old extras into a new price automatically.

**Normalized JSON** expects this envelope:

```json
{
  "schema_version": 1,
  "complete": true,
  "items": [{
    "external_id": "vps-2-de",
    "observed_at": "2026-12-19T08:00:00Z",
    "availability": "unknown",
    "pricing": {
      "schema_version": 1,
      "currency": "USD", "amount": "10.50",
      "billing_unit": "month", "price_scope": "instance",
      "renewal_amount": null, "upfront_amount": null,
      "commitment_months": null, "monthly_cap": null,
      "setup_fee": null, "storage_gb_month": null,
      "transfer_gb": null, "ipv4_month": null, "backup_month": null,
      "included_transfer_gb": null,
      "tax_basis": "unknown", "completeness": "partial", "notes": ""
    },
    "identity": {
      "category": "vps", "vcpu": 2, "ram_gb": 4, "storage_gb": 80,
      "storage_type": "nvme", "architecture": "x86_64",
      "cpu_allocation": "shared", "management": "self_managed",
      "gpu_model": null, "gpu_count": null, "vram_gb": null,
      "region": "Frankfurt", "country_code": "DE", "rental_type": "on_demand"
    }
  }]
}
```

Money values are decimal strings with at most six decimal places. Null means unknown, not free. `observed_at` is optional: absent values use request start time; old timestamps remain old, and timestamps materially in the future are rejected. `identity` is optional for manual review but required for automatic acceptance. See `importSchemas.ts` and `schemas.ts` for authoritative validation.

## Acceptance and manual control

Automatic acceptance requires both opt-ins, an unchanged complete hardware/region/rental identity, fresh data, a known previous and incoming base price, unchanged billing terms/currency/scope/extras, and a base-rate change within the configured percentage. Zero-price transitions always require review. New IDs are staged for mapping; no catalog objects are created automatically.

Manual price changes or verification pause that offer’s automatic-update opt-in. Pending approval checks the offer version, mapping, source version, and original observation age. It returns a conflict rather than overwriting a subsequent manual edit. Approval appends history with the original captured timestamp, never the approval time. Failed requests do not renew freshness. Missing IDs need two complete nonempty snapshots and explicit approval before being marked unavailable; empty or invalid responses never retire offers.

## Scheduling and alerts

The bundled scheduler calls `POST /api/cron/server-pricing` in its five-minute block. The run-once script includes the same call. Use the existing `CRON_SECRET` Bearer authentication. An external scheduler may call that endpoint every five minutes instead; use one scheduling mechanism. Sources have independent due times, so a 15-minute GPU interval and daily VPS interval can coexist. The UI queues jobs; it does not execute a provider request synchronously.

For an existing standalone application without the bundled five-minute task, schedule `sh /app/scripts/cron/run-once.sh server-pricing` every five minutes with a 120-second task timeout. This mode runs only pricing imports. Do not add it alongside the existing five-minute task, which already includes pricing.

Each tick claims at most two jobs. Database leases, unique active jobs, source versions, and offer versions protect against overlap, crashes, cancelled work, and duplicate commits. Retryable network errors, HTTP 408/429/5xx use up to three attempts with backoff and bounded Retry-After handling. Malformed or unsafe feeds stop immediately. More than two due sources drain over later ticks; large catalogs may need a dedicated worker or increased dispatch capacity after measurement.

Console **Needs attention** receives deduplicated alerts for terminal failures, overdue imports, expired mapped published prices, and a missing scheduler heartbeat. Episodes resolve on recovery and create a new alert if the issue returns. Connection-level email opt-in uses the existing system digest and its configured delivery service; it does not send an email per retry. The existing alert sweep also checks the pricing heartbeat, so a functioning alert scheduler can detect a stopped pricing job. A complete scheduler outage requires external uptime monitoring.

VPS defaults: poll daily, fresh for two days, expire after seven days. GPU defaults: poll every 15 minutes, fresh for 30 minutes, expire after two hours. These are editable policies, not a guarantee of live stock. Existing manual prices retain their seven/fourteen-day policy.

## Verification

```sh
node --experimental-strip-types --loader ./test/alias-loader.mjs --test test/serverImportAdapters.test.mjs test/serverImports.test.mjs test/serverSchemas.test.mjs test/serverCatalog.test.mjs test/serverFinder.test.mjs test/serverPublicCatalog.test.mjs
```

Tests apply the actual migrations in isolated PGlite databases and use synthetic feed responses. No provider secrets, application database, or outbound alert delivery are required.
