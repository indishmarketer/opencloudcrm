/** Runtime environment helpers shared between Node/Docker deployments and
 * Cloudflare Workers (`@opennextjs/cloudflare`). Keeping these checks and
 * dynamic module loaders in one place lets the codebase keep full Node
 * fidelity on VPS/Docker while avoiding native binaries, loopback fetches,
 * and cross-request TCP pools on Cloudflare Workers. */

type FetcherLike = {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
};

type HyperdriveLike = {
  connectionString?: string;
};

type CloudflareEnvLike = {
  HYPERDRIVE?: HyperdriveLike;
  ASSETS?: FetcherLike;
  WORKER_SELF_REFERENCE?: FetcherLike;
  DATABASE_URL?: string;
  [key: string]: unknown;
};

type CloudflareContextLike = {
  env?: CloudflareEnvLike;
};

const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

/** True when executing inside Cloudflare Workers (workerd) or during a
 * Cloudflare OpenNext production build (`CLOUDFLARE_BUILD=1`). */
export function isCloudflareRuntime(): boolean {
  if (process.env.CLOUDFLARE_BUILD === "1") return true;
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") return true;
  if (typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined") return true;
  return Boolean(getCloudflareContext());
}

/** Reads `@opennextjs/cloudflare`'s request context from the global symbol
 * without adding a hard runtime import that breaks Docker/VPS builds or
 * `node --test`. */
export function getCloudflareContext(): CloudflareContextLike | null {
  const ctx = (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT_SYMBOL];
  return ctx && typeof ctx === "object" ? (ctx as CloudflareContextLike) : null;
}

export function getCloudflareEnv(): CloudflareEnvLike | null {
  return getCloudflareContext()?.env ?? null;
}

/** Prefers Cloudflare Hyperdrive's pooled connection string when bound, then
 * the Worker/env `DATABASE_URL`. */
export function getRuntimeDatabaseUrl(): string | undefined {
  const env = getCloudflareEnv();
  return env?.HYPERDRIVE?.connectionString || env?.DATABASE_URL || process.env.DATABASE_URL;
}

export function getAssetsBinding(): FetcherLike | null {
  const assets = getCloudflareEnv()?.ASSETS;
  return assets && typeof assets.fetch === "function" ? assets : null;
}

export function getWorkerSelfReference(): FetcherLike | null {
  const selfRef = getCloudflareEnv()?.WORKER_SELF_REFERENCE;
  return selfRef && typeof selfRef.fetch === "function" ? selfRef : null;
}

/** Dynamically imports a Node-only package without webpack/OpenNext bundling
 * it into the Cloudflare Worker output. */
export async function loadOptionalModule<T = Record<string, unknown>>(specifier: string): Promise<T | null> {
  if (isCloudflareRuntime()) return null;
  try {
    return (await import(/* webpackIgnore: true */ specifier)) as T;
  } catch {
    return null;
  }
}

/** Synchronously loads a Node-only package via Node's builtin module loader
 * (used only by synchronous test helpers on Node 20.16+/22+). Throws a clear
 * error if invoked on Cloudflare Workers where raw Node packages do not exist. */
export function requireNodeModule<T = Record<string, unknown>>(specifier: string): T {
  if (isCloudflareRuntime()) {
    throw new Error(`Module "${specifier}" is not available in the Cloudflare Workers runtime.`);
  }
  const proc = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }).process;
  const mod = proc?.getBuiltinModule?.("module") as
    | { createRequire?: (url: string) => (id: string) => unknown }
    | undefined;
  if (!mod?.createRequire) {
    throw new Error(`Cannot synchronously load "${specifier}" in this runtime.`);
  }
  const req = mod.createRequire(import.meta.url);
  return req(specifier) as T;
}
