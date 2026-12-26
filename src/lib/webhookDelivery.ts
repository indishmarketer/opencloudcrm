import type { Agent, Dispatcher } from "undici";
import { signWebhookBody } from "@/lib/webhookSigning";
import { validateOutboundWebhookUrl } from "@/lib/webhookUrlValidation";
import { classifyHttpStatus, type DeliveryOutcome } from "@/lib/webhookRetry";
import { SITE_NAME } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { isCloudflareRuntime, loadOptionalModule, requireNodeModule } from "@/lib/runtime";

const MAX_RESPONSE_BYTES = 16 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;
export const WEBHOOK_USER_AGENT = `${SITE_NAME.replace(/\s+/g, "")}-Webhooks/1.0 (+${SITE_URL})`;

export type WebhookAttemptResult = {
  outcome: DeliveryOutcome;
  httpStatus: number | null;
  responseExcerpt: string | null;
  errorMessage: string | null;
};

async function performFetchDelivery(input: {
  url: string;
  secret: string;
  eventUuid: string;
  eventType: string;
  bodyJson: string;
  timeoutMs: number;
}): Promise<WebhookAttemptResult> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = signWebhookBody(input.secret, timestamp, input.bodyJson);

  try {
    const response = await fetch(input.url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(input.timeoutMs),
      headers: {
        "content-type": "application/json",
        "user-agent": WEBHOOK_USER_AGENT,
        "x-im-webhook-signature": signature,
        "x-im-webhook-timestamp": timestamp,
        "x-im-webhook-event-id": input.eventUuid,
        "x-im-webhook-event-type": input.eventType,
      },
      body: input.bodyJson,
    });

    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (size < MAX_RESPONSE_BYTES) {
            const remaining = MAX_RESPONSE_BYTES - size;
            chunks.push(value.subarray(0, remaining));
          }
          size += value.byteLength;
          if (size > MAX_RESPONSE_BYTES * 4) break;
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    }
    const excerpt = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8").slice(0, MAX_RESPONSE_BYTES);

    return {
      outcome: classifyHttpStatus(response.status),
      httpStatus: response.status,
      responseExcerpt: excerpt || null,
      errorMessage: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown delivery error";
    const isTimeout = /timeout|abort/i.test(message);
    return {
      outcome: "retryable_failure",
      httpStatus: null,
      responseExcerpt: null,
      errorMessage: (isTimeout ? "Request timed out: " : "") + message.slice(0, 500),
    };
  }
}

/**
 * The signing + HTTP + response-classification mechanics, with no SSRF/DNS
 * concern of its own -- that's `deliverWebhookAttempt` below, which is what
 * production code (the dispatcher, the console's test-send) actually calls.
 */
export async function performSignedHttpDelivery(input: {
  url: string;
  secret: string;
  eventUuid: string;
  eventType: string;
  bodyJson: string;
  timeoutMs?: number;
  dispatcher?: Dispatcher;
}): Promise<WebhookAttemptResult> {
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (isCloudflareRuntime()) {
    return performFetchDelivery({ ...input, timeoutMs });
  }

  const undici = await loadOptionalModule<typeof import("undici")>("undici");
  if (!undici?.request) {
    return performFetchDelivery({ ...input, timeoutMs });
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = signWebhookBody(input.secret, timestamp, input.bodyJson);

  try {
    const response = await undici.request(input.url, {
      method: "POST",
      dispatcher: input.dispatcher,
      headersTimeout: timeoutMs,
      bodyTimeout: timeoutMs,
      // No maxRedirections dispatcher option is set, so undici never
      // auto-follows a 3xx -- see webhookRetry.ts's classifyHttpStatus doc
      // comment for why that's deliberate.
      headers: {
        "content-type": "application/json",
        "user-agent": WEBHOOK_USER_AGENT,
        "x-im-webhook-signature": signature,
        "x-im-webhook-timestamp": timestamp,
        "x-im-webhook-event-id": input.eventUuid,
        "x-im-webhook-event-type": input.eventType,
      },
      body: input.bodyJson,
    });

    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of response.body) {
      if (size < MAX_RESPONSE_BYTES) {
        const remaining = MAX_RESPONSE_BYTES - size;
        chunks.push(Buffer.from(chunk).subarray(0, remaining));
      }
      size += chunk.length;
      if (size > MAX_RESPONSE_BYTES * 4) break;
    }
    const excerpt = Buffer.concat(chunks).toString("utf8").slice(0, MAX_RESPONSE_BYTES);

    return {
      outcome: classifyHttpStatus(response.statusCode),
      httpStatus: response.statusCode,
      responseExcerpt: excerpt || null,
      errorMessage: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown delivery error";
    const isTimeout = /timeout/i.test(message);
    return {
      outcome: "retryable_failure",
      httpStatus: null,
      responseExcerpt: null,
      errorMessage: (isTimeout ? "Request timed out: " : "") + message.slice(0, 500),
    };
  }
}

/** Builds an undici Agent whose connections for this request are pinned to
 * exactly one already-validated address, closing the DNS-rebinding TOCTOU
 * gap between SSRF validation and the real connect. Node/Docker only. */
export function createPinnedDispatcher(address: string, family: 4 | 6): Agent {
  const undici = requireNodeModule<typeof import("undici")>("undici");
  return new undici.Agent({
    connect: {
      lookup(_hostname, options, callback) {
        if (options?.all) {
          callback(null, [{ address, family }]);
        } else {
          callback(null, address, family);
        }
      },
    },
  });
}

/** Real production delivery path: SSRF-validates the destination, DNS-pins
 * the connection on Node/Docker (or relies on Cloudflare's public-only fetch
 * egress on Workers), then performs the signed request. */
export async function deliverWebhookAttempt(input: {
  url: string;
  secret: string;
  eventUuid: string;
  eventType: string;
  bodyJson: string;
  timeoutMs?: number;
}): Promise<WebhookAttemptResult> {
  const validation = await validateOutboundWebhookUrl(input.url);
  if (!validation.ok) {
    return { outcome: "permanent_failure", httpStatus: null, responseExcerpt: null, errorMessage: validation.reason };
  }

  if (isCloudflareRuntime()) {
    return performFetchDelivery({ ...input, timeoutMs: input.timeoutMs ?? DEFAULT_TIMEOUT_MS });
  }

  const dispatcher = createPinnedDispatcher(validation.resolvedAddress, validation.family as 4 | 6);

  try {
    return await performSignedHttpDelivery({ ...input, dispatcher });
  } finally {
    await dispatcher.close();
  }
}
