import { Pool } from "pg";
import type { PoolClient, QueryConfig, QueryResult, QueryResultRow } from "pg";
import { getRuntimeDatabaseUrl, isCloudflareRuntime } from "@/lib/runtime";

// Not imported from "next/constants": that package resolves fine inside
// Next's own webpack build but breaks plain Node ESM resolution (this
// project's test suite runs under node --test, not Next) -- see
// test/alias-loader.mjs. This value is Next's own stable, documented
// build-phase constant (confirmed equal to PHASE_PRODUCTION_BUILD).
const PHASE_PRODUCTION_BUILD = "phase-production-build";

declare global {
  var _pgPool: Pool | undefined;
}

/** True when a Postgres error is a unique-violation (23505), i.e. a
 * duplicate insert on a unique constraint/index. Used to distinguish "name
 * already exists" from genuine server/DB failures so the latter are never
 * misreported to the user as a validation error. */
export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Error && "code" in err && (err as { code?: unknown }).code === "23505";
}

function getNodePool(): Pool {
  if (!global._pgPool) {
    const p = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
    });
    // Idle clients emit 'error' on unexpected disconnects (e.g. the DB
    // restarting) -- without a handler, that's an uncaught exception that
    // crashes the whole Node process instead of just failing the next query.
    p.on("error", (err) => {
      console.error("Unexpected error on idle Postgres client:", err);
    });
    global._pgPool = p;
  }
  return global._pgPool;
}

function createWorkerPool(): Pool {
  const connectionString = getRuntimeDatabaseUrl();
  if (!connectionString) {
    throw new Error("DATABASE_URL (or Cloudflare Hyperdrive HYPERDRIVE binding) is not configured.");
  }
  // Cloudflare Workers disallow reusing open TCP sockets across requests.
  // With Hyperdrive bound, Cloudflare handles real connection pooling at the
  // edge, so a short-lived max:1 pool per operation is cheap and safe.
  const p = new Pool({
    connectionString,
    max: 1,
    idleTimeoutMillis: 1000,
    connectionTimeoutMillis: 10_000,
  });
  p.on("error", (err) => {
    console.error("Unexpected error on Postgres client:", err);
  });
  return p;
}

function wrapWorkerClient(client: PoolClient, workerPool: Pool): PoolClient {
  let released = false;
  const originalRelease = client.release.bind(client);
  client.release = (err?: Error | boolean) => {
    if (released) return;
    released = true;
    originalRelease(err);
    void workerPool.end().catch(() => {});
  };
  return client;
}

async function workerQuery<R extends QueryResultRow = QueryResultRow, I = unknown[]>(
  queryTextOrConfig: string | QueryConfig<I>,
  values?: I,
): Promise<QueryResult<R>> {
  const workerPool = createWorkerPool();
  try {
    return await workerPool.query<R, I>(queryTextOrConfig, values);
  } finally {
    await workerPool.end().catch(() => {});
  }
}

async function workerConnect(): Promise<PoolClient> {
  const workerPool = createWorkerPool();
  try {
    const client = await workerPool.connect();
    return wrapWorkerClient(client, workerPool);
  } catch (err) {
    await workerPool.end().catch(() => {});
    throw err;
  }
}

// Preserve the exact `pool` export shape for all existing callers while
// avoiding a global long-lived TCP Pool inside Cloudflare Workers.
export const pool: Pool = new Proxy({} as Pool, {
  get(_target, prop) {
    if (isCloudflareRuntime()) {
      if (prop === "query") return workerQuery;
      if (prop === "connect") return workerConnect;
      if (prop === "end") return async () => {};
      if (prop === "on") return () => pool;
    }
    const target = getNodePool();
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

/** Runs a DB read that's safe to skip during `next build`: a fresh
 * self-host install's database may not exist or be migrated yet when the
 * Docker image builds (see Dockerfile -- migrations run on container boot,
 * which is after the image is already built), so a query that only feeds
 * static generation shouldn't fail the whole production build over it.
 * Falls back to `fallback` ONLY during that build phase; an identical
 * failure at request time (a real outage) still throws normally so it
 * surfaces as an actual error instead of silently serving stale/empty
 * data. Mirrors the pattern already used for site_settings reads in
 * siteChrome.ts / siteIdentity.ts, generalized for callers that can't
 * afford to return defaults at runtime too. */
export async function buildSafe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
      console.error("DB read failed during build, using fallback.", err);
      return fallback;
    }
    throw err;
  }
}

export async function withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
