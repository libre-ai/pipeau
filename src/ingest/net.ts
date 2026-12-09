// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class FetchRefused extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "FetchRefused";
    this.code = code;
  }
}

/** True for loopback, private, link-local, CGNAT, multicast, reserved and cloud-metadata addresses. */
export function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isPrivateV4(address);
  if (family === 6) return isPrivateV6(address);
  return true;
}

function isPrivateV4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  const [a = 0, b = 0] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateV6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  const mapped = /^(?:0{0,4}:){2,5}(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped?.[1]) return isPrivateV4(mapped[1]);
  const hexMapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
  if (hexMapped) {
    const hi = Number.parseInt(hexMapped[1] ?? "0", 16);
    const lo = Number.parseInt(hexMapped[2] ?? "0", 16);
    return isPrivateV4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  if (/^f[cd]/.test(lower)) return true;
  if (/^fe[89ab]/.test(lower)) return true;
  if (/^ff/.test(lower)) return true;
  if (lower.startsWith("2001:db8")) return true;
  return false;
}

export interface FetchLimits {
  maxBytes: number;
  timeoutMs: number;
  maxRedirects: number;
}

export const DEFAULT_LIMITS: FetchLimits = {
  maxBytes: 15 * 1024 * 1024,
  timeoutMs: 20_000,
  maxRedirects: 5,
};

export interface SafeFetchOptions extends Partial<FetchLimits> {
  /** Host names allowed even though they resolve to a private address. For tests and trusted intranets. */
  allowPrivateHosts?: readonly string[];
  /** Resolver override. */
  resolve?: (host: string) => Promise<string[]>;
  userAgent?: string;
}

export interface Fetched {
  finalUrl: string;
  status: number;
  contentType: string;
  bytes: Uint8Array;
  redirects: string[];
}

async function defaultResolve(host: string): Promise<string[]> {
  const found = await lookup(host, { all: true });
  return found.map((f) => f.address);
}

/** Validate a URL against the SSRF policy without fetching it. */
export async function assertPublicUrl(
  raw: string,
  options: SafeFetchOptions = {},
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FetchRefused("url_invalide", `URL invalide : ${raw}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchRefused("schema_refuse", `Schéma refusé : ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new FetchRefused(
      "identifiants_refuses",
      "URL avec identifiants refusée.",
    );
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const allowed = options.allowPrivateHosts?.includes(host) === true;
  if (!allowed) {
    const lower = host.toLowerCase();
    if (
      lower === "localhost" ||
      lower.endsWith(".localhost") ||
      lower.endsWith(".local") ||
      lower.endsWith(".internal") ||
      lower === "metadata.google.internal"
    ) {
      throw new FetchRefused("hote_prive", `Hôte privé refusé : ${host}`);
    }
    const addresses = isIP(host)
      ? [host]
      : await (options.resolve ?? defaultResolve)(host);
    if (addresses.length === 0) {
      throw new FetchRefused("resolution", `Aucune adresse pour ${host}`);
    }
    for (const address of addresses) {
      if (isPrivateAddress(address)) {
        throw new FetchRefused(
          "adresse_privee",
          `${host} résout vers une adresse non publique (${address}).`,
        );
      }
    }
  }
  return url;
}

async function readCapped(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    throw new FetchRefused(
      "trop_gros",
      `Contenu de ${declared} octets au-delà de ${maxBytes}.`,
    );
  }
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new FetchRefused(
        "trop_gros",
        `Contenu au-delà de ${maxBytes} octets.`,
      );
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** Fetch with the SSRF policy applied at every redirect hop, a size cap and a timeout. */
export async function safeFetch(
  raw: string,
  options: SafeFetchOptions = {},
): Promise<Fetched> {
  const limits = { ...DEFAULT_LIMITS, ...stripUndefined(options) };
  const redirects: string[] = [];
  let current = raw;
  for (let hop = 0; hop <= limits.maxRedirects; hop++) {
    const url = await assertPublicUrl(current, options);
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(limits.timeoutMs),
      headers: {
        "user-agent":
          options.userAgent ?? "pipeau/0.4 (+https://github.com/libre-ai)",
        accept:
          "text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.5",
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new FetchRefused(
          "redirection_vide",
          "Redirection sans Location.",
        );
      }
      current = new URL(location, url).toString();
      redirects.push(current);
      await response.body?.cancel();
      continue;
    }
    const bytes = await readCapped(response, limits.maxBytes);
    return {
      finalUrl: url.toString(),
      status: response.status,
      contentType: response.headers.get("content-type") ?? "",
      bytes,
      redirects,
    };
  }
  throw new FetchRefused(
    "trop_de_redirections",
    `Plus de ${limits.maxRedirects} redirections.`,
  );
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}
