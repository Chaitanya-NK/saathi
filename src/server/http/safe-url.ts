import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { badRequest } from "./errors";

/**
 * Server-side request forgery guard for any URL the server fetches on a user's behalf.
 * Blocks non-HTTP schemes, credentials in URLs, and hosts that resolve to private networks.
 */

const BLOCKED_HOSTNAMES = new Set(["localhost", "metadata.google.internal"]);

export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224 // multicast and reserved
    );
  }
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("fc") || v.startsWith("fd")) return true; // unique local
    if (v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb")) return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped?.[1]) return isPrivateIp(mapped[1]);
    return false;
  }
  return true; // not an IP at all: treat as unsafe
}

/** Validates shape only (no DNS). Exported for unit tests and client-side hints. */
export function parsePublicHttpUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw badRequest("That is not a valid URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw badRequest("Only http and https links are supported.");
  }
  if (url.username || url.password) throw badRequest("Links with credentials are not allowed.");
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw badRequest("That address is not allowed.");
  }
  if (isIP(host.replace(/^\[|\]$/g, "")) && isPrivateIp(host.replace(/^\[|\]$/g, ""))) {
    throw badRequest("That address is not allowed.");
  }
  return url;
}

/** Full check: shape plus DNS resolution of every address the host points to. */
export async function assertPublicUrl(input: string): Promise<URL> {
  const url = parsePublicHttpUrl(input);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return url;
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw badRequest("Could not resolve that link's host.");
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw badRequest("That address is not allowed.");
  }
  return url;
}

/**
 * Fetches a public URL with SSRF checks on every redirect hop, a timeout and a size cap.
 */
export async function safeFetch(
  input: string,
  { timeoutMs = 10_000, maxBytes = 5 * 1024 * 1024, maxRedirects = 3 } = {},
): Promise<{ url: URL; contentType: string; body: Uint8Array }> {
  let current = await assertPublicUrl(input);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": "SaathiBot/1.0 (+https://github.com/)", accept: "text/html,application/pdf,*/*;q=0.5" },
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw badRequest("The link redirected without a destination.");
      current = await assertPublicUrl(new URL(location, current).toString());
      continue;
    }
    if (!res.ok) throw badRequest(`The site responded with ${res.status}.`);
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > maxBytes) throw badRequest("That page is too large to read.");
    const body = await readCapped(res, maxBytes);
    return { url: current, contentType: res.headers.get("content-type") ?? "", body };
  }
  throw badRequest("The link redirected too many times.");
}

async function readCapped(res: Response, maxBytes: number): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw badRequest("That page is too large to read.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}
