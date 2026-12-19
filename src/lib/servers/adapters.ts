import { Agent, request, type Dispatcher } from "undici";
import { validateOutboundWebhookUrl } from "@/lib/webhookUrlValidation";
import { publicUrlSchema } from "@/lib/servers/schemas";
import { mappedConfigSchema, snapshotSchema, type PriceSource, type FeedItem } from "@/lib/servers/importSchemas";

export class ImportFailure extends Error {
  code: string; retryable: boolean; retryAfterSeconds: number;
  constructor(code: string, retryable = false, retryAfterSeconds = 0) { super(code); this.code = code; this.retryable = retryable; this.retryAfterSeconds = retryAfterSeconds; }
}

export function fieldAt(value: unknown, path: string): unknown {
  if (!path) return value;
  let current: unknown = value;
  for (const key of path.split(".")) {
    if (["__proto__", "prototype", "constructor"].includes(key) || !current || typeof current !== "object" || !Object.hasOwn(current, key)) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

export function normalizeSnapshot(raw: unknown, source: Pick<PriceSource, "adapter" | "adapter_config">): FeedItem[] {
  try {
    if (source.adapter === "normalized_json") return snapshotSchema.parse(raw).items;
    const config = mappedConfigSchema.parse(source.adapter_config);
    if (config.complete_path && fieldAt(raw, config.complete_path) !== true) throw new ImportFailure("incomplete_snapshot");
    for (const next of ["next", "next_page", "next_cursor", "links.next", "pagination.next", "meta.next_page"]) {
      const value = fieldAt(raw, next);
      if (value !== undefined && value !== null && value !== false && value !== "" && value !== 0) throw new ImportFailure("pagination_not_supported");
    }
    const items = fieldAt(raw, config.items_path);
    if (!Array.isArray(items) || !items.length || items.length > 1000) throw new ImportFailure("invalid_item_count");
    return snapshotSchema.parse({ schema_version: 1, complete: true, items: items.map((row) => {
      const id = fieldAt(row, config.id_path);
      const amount = fieldAt(row, config.amount_path);
      if ((typeof id !== "string" && typeof id !== "number") || (typeof id === "number" && !Number.isSafeInteger(id))) throw new ImportFailure("invalid_external_id");
      // Small JSON numbers can be represented at six decimal places; larger rates
      // must be strings to avoid losing source precision during JSON parsing.
      if (typeof amount !== "string" && !(typeof amount === "number" && Number.isFinite(amount) && amount >= 0 && amount <= 1000000)) throw new ImportFailure("invalid_price");
      return { external_id: String(id), pricing: {
        schema_version: 1, currency: config.currency_path ? fieldAt(row, config.currency_path) : config.currency,
        amount: String(amount), billing_unit: config.billing_unit, price_scope: config.price_scope,
        renewal_amount: null, upfront_amount: null, commitment_months: null, monthly_cap: null,
        setup_fee: null, storage_gb_month: null, transfer_gb: null, ipv4_month: null, backup_month: null,
        included_transfer_gb: null, tax_basis: "unknown", completeness: "partial",
        notes: "Base rate imported from a mapped JSON feed. Other charges and hardware identity need review.",
      } };
    }) }).items;
  } catch (error) { if (error instanceof ImportFailure) throw error; throw new ImportFailure("invalid_feed_schema"); }
}

export async function readPricingResponse(response: Pick<Dispatcher.ResponseData, "statusCode" | "headers" | "body">, source: Pick<PriceSource, "adapter" | "adapter_config">): Promise<FeedItem[]> {
  if (response.statusCode !== 200) {
    response.body.destroy();
    const retry = response.headers["retry-after"];
    const delay = typeof retry === "string" ? /^\d+$/.test(retry) ? Number(retry) : Math.ceil((Date.parse(retry) - Date.now()) / 1000) : 0;
    throw new ImportFailure(`http_${response.statusCode}`, response.statusCode === 408 || response.statusCode === 429 || response.statusCode >= 500, Number.isFinite(delay) ? Math.min(86400, Math.max(0, delay)) : 0);
  }
  if (!String(response.headers["content-type"] || "").toLowerCase().includes("json")) { response.body.destroy(); throw new ImportFailure("expected_json"); }
  const chunks: Buffer[] = []; let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 2 * 1024 * 1024) { response.body.destroy(); throw new ImportFailure("response_too_large"); }
    chunks.push(Buffer.from(chunk));
  }
  let raw: unknown;
  try { raw = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new ImportFailure("invalid_json"); }
  return normalizeSnapshot(raw, source);
}

export async function fetchPriceSnapshot(source: PriceSource): Promise<FeedItem[]> {
  const url = publicUrlSchema.safeParse(source.endpoint_url);
  if (!url.success || !url.data || (new URL(url.data).port && new URL(url.data).port !== "443")) throw new ImportFailure("unsafe_endpoint");
  const validation = await Promise.race([
    validateOutboundWebhookUrl(url.data),
    new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(new ImportFailure("dns_timeout", true)), 5000); timer.unref(); }),
  ]);
  if (!validation.ok) throw new ImportFailure("endpoint_dns_or_address_rejected");
  let token: string | undefined;
  if (source.credential_env) {
    if (!/^SERVER_PRICING_[A-Z0-9_]+$/.test(source.credential_env)) throw new ImportFailure("invalid_credential_reference");
    token = process.env[source.credential_env];
    if (!token || token.length > 8000 || /[\r\n]/.test(token)) throw new ImportFailure("credential_not_configured");
  }
  const agent = new Agent({ connect: { timeout: 10000, lookup(_host, options, callback) {
    if (options?.all) callback(null, [{ address: validation.resolvedAddress, family: validation.family }]);
    else callback(null, validation.resolvedAddress, validation.family);
  } } });
  try {
    const response = await request(url.data, {
      method: "GET", dispatcher: agent, signal: AbortSignal.timeout(12000), headersTimeout: 10000, bodyTimeout: 10000,
      headers: { accept: "application/json", "user-agent": "ServerCatalogPricing/1.0", ...(token ? source.auth_header === "bearer" ? { authorization: `Bearer ${token}` } : { "x-api-key": token } : {}) },
    });
    return await readPricingResponse(response, source);
  } catch (error) { if (error instanceof ImportFailure) throw error; throw new ImportFailure("network_or_timeout", true); }
  finally { await agent.close(); }
}
