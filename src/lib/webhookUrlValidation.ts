import ipaddr from "ipaddr.js";
import type dns from "node:dns";
import { isCloudflareRuntime, loadOptionalModule } from "@/lib/runtime";

export type UrlValidationResult =
  | { ok: true; resolvedAddress: string; family: number }
  | { ok: false; reason: string };

/** Rejects loopback, private (RFC1918), link-local (including the
 * 169.254.169.254 cloud metadata address), unique-local, and any other
 * non-"unicast" range. ipaddr.js's range() already classifies all of these
 * correctly for both IPv4 and IPv6 (link-local, uniqueLocal, loopback, etc.
 * are all distinct from "unicast"). */
function isPublicAddress(address: string): boolean {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

/** Validates an outbound webhook destination URL for SSRF safety:
 * HTTPS-only in production, no embedded credentials, and DNS resolves only
 * to public addresses on Node/Docker. On Cloudflare Workers (where raw DNS
 * lookup is unavailable), literal IPs and local hostnames are rejected here
 * and `global_fetch_strictly_public` enforces public egress at the edge. */
export async function validateOutboundWebhookUrl(rawUrl: string): Promise<UrlValidationResult> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Not a valid URL." };
  }

  const allowHttp = process.env.NODE_ENV !== "production";
  const allowedProtocols = allowHttp ? ["http:", "https:"] : ["https:"];
  if (!allowedProtocols.includes(parsed.protocol)) {
    return { ok: false, reason: allowHttp ? "Only HTTP and HTTPS URLs are allowed." : "Only HTTPS URLs are allowed in production." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URLs containing credentials are not allowed." };
  }

  const hostname = parsed.hostname;
  const normalizedHost = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !normalizedHost ||
    normalizedHost === "localhost" ||
    normalizedHost.endsWith(".localhost") ||
    normalizedHost.endsWith(".local") ||
    normalizedHost.endsWith(".internal")
  ) {
    return { ok: false, reason: "Private, loopback, link-local, and other non-public destinations are not allowed." };
  }

  // Literal IP hostnames skip DNS entirely -- validate the literal directly.
  if (ipaddr.isValid(normalizedHost)) {
    if (!isPublicAddress(normalizedHost)) {
      return { ok: false, reason: "Private, loopback, link-local, and other non-public destinations are not allowed." };
    }
    const parsedIp = ipaddr.process(normalizedHost);
    return { ok: true, resolvedAddress: normalizedHost, family: parsedIp.kind() === "ipv6" ? 6 : 4 };
  }

  if (isCloudflareRuntime()) {
    return { ok: true, resolvedAddress: hostname, family: 4 };
  }

  const dnsMod = await loadOptionalModule<typeof dns>("node:dns");
  if (!dnsMod?.promises) {
    return { ok: true, resolvedAddress: hostname, family: 4 };
  }

  let records: dns.LookupAddress[];
  try {
    records = await dnsMod.promises.lookup(hostname, { all: true, verbatim: true });
  } catch {
    return { ok: false, reason: "The destination host name did not resolve." };
  }
  if (records.length === 0) {
    return { ok: false, reason: "The destination host name did not resolve." };
  }
  for (const record of records) {
    if (!isPublicAddress(record.address)) {
      return { ok: false, reason: "Private, loopback, link-local, and other non-public destinations are not allowed." };
    }
  }

  return { ok: true, resolvedAddress: records[0].address, family: records[0].family };
}
