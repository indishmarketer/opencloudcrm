import ipaddr from "ipaddr.js";
import type { Agent } from "undici";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE } from "@/lib/imagePolicy";
import { isCloudflareRuntime, loadOptionalModule, requireNodeModule } from "@/lib/runtime";

function assertPublicIp(address: string): void {
  const parsed = ipaddr.process(address);
  if (parsed.range() !== "unicast") {
    throw new Error("Private or reserved network destinations are not allowed.");
  }
}

function assertPublicHostname(hostname: string): void {
  const lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !lower ||
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    throw new Error("Private or reserved network destinations are not allowed.");
  }
  if (ipaddr.isValid(lower)) {
    assertPublicIp(lower);
  }
}

export function createPinnedImageDispatcher(address: string, family: 4 | 6): Agent {
  const undici = requireNodeModule<typeof import("undici")>("undici");
  return new undici.Agent({
    connect: {
      lookup(_hostname, options, callback) {
        if (options?.all) callback(null, [{ address, family }]);
        else callback(null, address, family);
      },
    },
  });
}

async function readWebResponseCapped(body: ReadableStream<Uint8Array> | null, maximumBytes: number): Promise<Buffer> {
  if (!body) throw new Error("Remote image is empty.");
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximumBytes) throw new Error("Remote image is too large.");
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size === 0) throw new Error("Remote image is empty.");
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

async function fetchSafeRemoteImageEdge(
  rawUrl: string,
  maximumBytes: number,
): Promise<{ bytes: Buffer; contentType: string }> {
  let current = new URL(rawUrl);

  for (let redirectCount = 0; redirectCount <= 3; redirectCount++) {
    if (!["http:", "https:"].includes(current.protocol)) {
      throw new Error("Only HTTP and HTTPS image URLs are allowed.");
    }
    if (current.username || current.password) {
      throw new Error("URLs containing credentials are not allowed.");
    }
    assertPublicHostname(current.hostname);

    const response = await fetch(current.toString(), {
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
      headers: { "user-agent": "IndishMarketer-ImageFetcher/1.0" },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => {});
      if (!location) throw new Error("Invalid redirect.");
      current = new URL(location, current);
      continue;
    }

    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {});
      throw new Error("Remote server rejected the image request.");
    }

    const contentType = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!ALLOWED_IMAGE_TYPES[contentType]) {
      await response.body?.cancel().catch(() => {});
      throw new Error("Remote content is not an allowed image.");
    }

    const declaredLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > maximumBytes) {
      await response.body?.cancel().catch(() => {});
      throw new Error("Remote image is too large.");
    }

    const bytes = await readWebResponseCapped(response.body, maximumBytes);
    return { bytes, contentType };
  }

  throw new Error("Too many redirects.");
}

export async function fetchSafeRemoteImage(
  rawUrl: string,
  maximumBytes = MAX_IMAGE_SIZE,
): Promise<{ bytes: Buffer; contentType: string }> {
  if (isCloudflareRuntime()) {
    return fetchSafeRemoteImageEdge(rawUrl, maximumBytes);
  }

  const dns = await loadOptionalModule<typeof import("node:dns")>("node:dns");
  const undici = await loadOptionalModule<typeof import("undici")>("undici");
  if (!dns?.promises || !undici?.Agent || !undici?.request) {
    return fetchSafeRemoteImageEdge(rawUrl, maximumBytes);
  }

  let current = new URL(rawUrl);

  for (let redirectCount = 0; redirectCount <= 3; redirectCount++) {
    if (!["http:", "https:"].includes(current.protocol)) {
      throw new Error("Only HTTP and HTTPS image URLs are allowed.");
    }
    if (current.username || current.password) {
      throw new Error("URLs containing credentials are not allowed.");
    }

    const records = await dns.promises.lookup(current.hostname, { all: true, verbatim: true });
    if (records.length === 0) throw new Error("Remote host did not resolve.");
    records.forEach(({ address }) => assertPublicIp(address));

    const selected = records[0];
    const dispatcher = new undici.Agent({
      connect: {
        lookup(_hostname, options, callback) {
          if (options?.all) callback(null, [{ address: selected.address, family: selected.family }]);
          else callback(null, selected.address, selected.family as 4 | 6);
        },
      },
    });

    try {
      const response = await undici.request(current, {
        dispatcher,
        headersTimeout: 8_000,
        bodyTimeout: 8_000,
        headers: { "user-agent": "IndishMarketer-ImageFetcher/1.0" },
      });

      if (response.statusCode >= 300 && response.statusCode < 400) {
        const location = response.headers.location;
        await response.body.dump();
        if (typeof location !== "string") throw new Error("Invalid redirect.");
        current = new URL(location, current);
        continue;
      }

      if (response.statusCode !== 200) throw new Error("Remote server rejected the image request.");

      const contentType = String(response.headers["content-type"] || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (!ALLOWED_IMAGE_TYPES[contentType]) throw new Error("Remote content is not an allowed image.");

      const declaredLength = Number(response.headers["content-length"]);
      if (Number.isFinite(declaredLength) && declaredLength > maximumBytes) {
        throw new Error("Remote image is too large.");
      }

      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > maximumBytes) throw new Error("Remote image is too large.");
        chunks.push(Buffer.from(chunk));
      }
      if (size === 0) throw new Error("Remote image is empty.");

      return { bytes: Buffer.concat(chunks), contentType };
    } finally {
      // destroy, not close: close() waits for every response body to be
      // read, and the error paths above throw without reading it (a 404
      // page instead of an icon), which left the request hanging forever.
      await dispatcher.destroy();
    }
  }

  throw new Error("Too many redirects.");
}
