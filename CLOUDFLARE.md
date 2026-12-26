# Deploying OpenCloudCRM on Cloudflare

> **Why Cloudflare Workers (`@opennextjs/cloudflare`) instead of legacy Cloudflare Pages?**
> OpenCloudCRM uses **Next.js 16**. Cloudflare's legacy Pages adapter (`@cloudflare/next-on-pages`) is deprecated and does not support Next.js 16.
> Cloudflare's official path for Next.js 16 is **Cloudflare Workers + OpenNext (`@opennextjs/cloudflare`)** with static assets served via the `ASSETS` binding — this gives you the same global edge network, custom domains, GitHub deployments, and preview URLs as Cloudflare Pages.

## Prerequisites

1. A **Cloudflare account** (note: large full-stack SaaS apps typically need the **Workers Paid** plan if the compressed Worker bundle exceeds the Free plan's size limit or CPU limit).
2. An **external PostgreSQL database** (Neon, Supabase, Railway, AWS RDS, or a VPS running PostgreSQL 16).
3. Your database migrations applied from a machine with Node.js:
   ```bash
   DATABASE_URL="postgres://..." npm run migrate
   ```
4. **Cloudflare Hyperdrive** (recommended) pointing at your PostgreSQL database so Workers get low-latency edge connection pooling.

## Quick Setup & Deploy

1. **Create a Hyperdrive config** (optional if using a serverless Postgres URL, strongly recommended for TCP Postgres):
   ```bash
   npx wrangler hyperdrive create opencloudcrm-db --connection-string="postgres://USER:PASS@HOST:5432/DB"
   ```
   Copy the returned Hyperdrive ID and uncomment the `"hyperdrive"` block in `wrangler.jsonc`.

2. **Set runtime secrets** in Cloudflare (`wrangler secret put <NAME>` or in the Cloudflare Dashboard under **Workers & Pages -> opencloudcrm -> Settings -> Variables and Secrets**):
   - Required: `SESSION_SECRET`, `CRON_SECRET`, `SITE_URL` (or `NEXT_PUBLIC_SITE_URL`), `ASSET_DOMAIN`
   - Required if not using Hyperdrive: `DATABASE_URL`
   - Optional integrations (see `.env.example`): R2 (`R2_*`), email (`BREVO_*` / `SES_*`), payments (`RAZORPAY_*`, `PAYPAL_*`), OAuth, WhatsApp, Mux, Cal.com, AI keys, Sentry, Turnstile.

3. **Build and deploy locally:**
   ```bash
   npm ci
   npm run build:cloudflare
   npm run deploy:cloudflare
   ```

4. **Or deploy from GitHub (Cloudflare Workers Builds):**
   - In the Cloudflare Dashboard: **Workers & Pages -> Create -> Import a repository** -> select `officialhydro/opencloudcrm`.
   - Build command: `npm run build:cloudflare`
   - Deploy command: `npx --yes wrangler@4.177.0 deploy`
   - Add your build-time `NEXT_PUBLIC_*` variables and runtime secrets in the Worker settings.

## What Changed for Cloudflare Compatibility

All changes preserve full compatibility with the existing **Docker / VPS** deployment path (`Dockerfile` and `docker-compose.yml`).

- **`src/lib/runtime.ts`**: Detects Cloudflare Workers (`workerd` / `CLOUDFLARE_BUILD=1`), reads `HYPERDRIVE`, `ASSETS`, and `WORKER_SELF_REFERENCE` bindings safely, and provides lazy Node-only module loading so native/Node packages are not bundled into the Worker.
- **`src/lib/db.ts`**: Avoids reusing a global long-lived TCP `pg.Pool` across requests on Cloudflare Workers; resolves `HYPERDRIVE.connectionString` first (falling back to `DATABASE_URL`) and closes short-lived `max: 1` pools after each query/transaction.
- **`src/lib/imagePolicy.ts`, `src/lib/r2Upload.ts`, `src/lib/logoFetch.ts`, `src/lib/toolsOgImage.tsx`, `src/app/api/directory/screenshot-from-url/route.ts`**: Replace static `sharp` imports with pure-JS magic-byte image validation (PNG/JPEG/GIF/WebP) and lazy `sharp` loading so uploads work on Workers without native binaries. On Workers, images are stored in their validated original format instead of being re-encoded to WebP, and server-side SVG rasterization returns a clear error.
- **`src/lib/safeRemoteImage.ts`, `src/lib/siteMetadata.ts`, `src/lib/webhookUrlValidation.ts`, `src/lib/webhookDelivery.ts`**: Use standard `fetch()` with `redirect: "manual"`, streaming byte caps, and `ipaddr.js` private/loopback blocking on Cloudflare Workers (paired with `global_fetch_strictly_public` in `wrangler.jsonc`). Node/Docker keeps DNS-pinned `undici` connections.
- **`src/lib/servers/aiSearch.ts`**: Replaces `node:net`'s `isIP` with `ipaddr.isValid`.
- **`src/lib/dbBackup.ts`**: Lazily loads `node:child_process`/`node:zlib` and returns an explicit error on Workers (no `pg_dump` binary exists there). Use your Postgres provider's automated snapshots or a scheduled GitHub Action running `pg_dump`.
- **`src/app/icon.tsx`, `src/app/apple-icon.tsx`**: Serve `/default-favicon.png` from the Cloudflare `ASSETS` binding (or redirect) instead of reading disk with `node:fs`.
- **`scripts/generate-console-search-exclusions.mjs`, `src/lib/consolePageSearch.ts`, `src/data/console-search-routes.json`**: Pre-generate console search routes into JSON instead of reading `.next/server/app-paths-manifest.json` from disk at runtime.
- **`src/proxy.ts`**: Uses the `WORKER_SELF_REFERENCE` service binding on Cloudflare Workers instead of fetching `http://127.0.0.1:3000`.
- **`next.config.ts`**: Sets `serverExternalPackages: ["sharp", "undici"]` and disables Next's `sharp`-based image optimizer (`images.unoptimized: true`) when `CLOUDFLARE_BUILD=1`.
- **`.github/workflows/cloudflare-build.yml`**: Runs `npm ci`, console index generation, `npm run typecheck`, `npm run test`, and `npm run build:cloudflare` on pushes/PRs.

## Known Limitations on Cloudflare Workers

- **Scheduled jobs (cron):** Replace `scripts/cron/scheduler.sh` with Cloudflare **Cron Triggers** (or an external cron service such as cron-job.org / GitHub Actions) calling `/api/cron/*` with `Authorization: Bearer $CRON_SECRET`.
- **Database backups (`/api/cron/db-backup`):** `pg_dump` cannot run inside a Worker — enable automated backups on your Postgres host or run `pg_dump` in a scheduled workflow.
- **Image transcoding & SVG rasterization:** Because `sharp` cannot run in Workers, uploaded images are validated via magic bytes and stored in their original format (PNG/JPEG/GIF/WebP), and SVG-to-PNG rasterization via `/api/v1/media` is disabled on Workers.
- **Bundle size:** Check the output of the **Report OpenNext bundle size** step in `.github/workflows/cloudflare-build.yml` after large dependency changes.
