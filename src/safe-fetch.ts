import { ALLOWED_FETCH_URLS, ALLOWED_HOSTS } from "./catalog.js";
import {
  FETCH_MAX_BYTES,
  FETCH_TIMEOUT_MS,
  SERVER_NAME,
  SERVER_VERSION,
} from "./constants.js";

export class SafeFetchError extends Error {
  readonly code: string;
  readonly httpStatus?: number;

  constructor(code: string, message: string, httpStatus?: number) {
    super(message);
    this.name = "SafeFetchError";
    this.code = code;
    if (httpStatus !== undefined) this.httpStatus = httpStatus;
  }
}

export type SafeJsonResult = {
  url: string;
  httpStatus: number;
  latencyMs: number;
  body: unknown;
};

function assertAllowedUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new SafeFetchError("invalid_url", "Refusing to fetch an invalid URL.");
  }

  if (url.protocol !== "https:") {
    throw new SafeFetchError("forbidden_url", "Only HTTPS URLs on allowlisted hosts may be fetched.");
  }
  if (url.username || url.password) {
    throw new SafeFetchError("forbidden_url", "URLs with credentials are not allowed.");
  }
  if (url.port) {
    throw new SafeFetchError("forbidden_url", "Only the default HTTPS port is allowed.");
  }
  if (url.search || url.hash) {
    throw new SafeFetchError("forbidden_url", "Query strings and fragments are not allowed on fetched URLs.");
  }
  if (!ALLOWED_HOSTS.has(url.hostname)) {
    throw new SafeFetchError("forbidden_host", `Host ${url.hostname} is not on the fixed allowlist.`);
  }

  const normalized = `${url.protocol}//${url.hostname}${url.pathname}`;
  if (!ALLOWED_FETCH_URLS.has(normalized) && !ALLOWED_FETCH_URLS.has(input)) {
    throw new SafeFetchError("forbidden_path", "Only catalog health and teaser URLs may be fetched.");
  }
  return url;
}

async function readLimitedBody(res: Response, maxBytes: number): Promise<string> {
  const declared = res.headers.get("content-length");
  if (declared) {
    const size = Number(declared);
    if (Number.isFinite(size) && size > maxBytes) {
      throw new SafeFetchError("response_too_large", `Response exceeds the ${maxBytes} byte limit.`);
    }
  }

  if (!res.body) {
    return "";
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      received += value.byteLength;
      if (received > maxBytes) {
        throw new SafeFetchError("response_too_large", `Response exceeds the ${maxBytes} byte limit.`);
      }
      chunks.push(value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore
    }
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}

/**
 * GET a catalog health or teaser URL. Hosts, paths, protocol and port are
 * fixed; redirects are not followed (zero SSRF). No secrets are sent.
 */
export async function safeGetJson(urlString: string): Promise<SafeJsonResult> {
  const url = assertAllowedUrl(urlString);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const started = Date.now();

  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        accept: "application/json",
        "user-agent": `${SERVER_NAME}/${SERVER_VERSION}`,
      },
    });

    const latencyMs = Date.now() - started;

    if (res.status >= 300 && res.status < 400) {
      throw new SafeFetchError("redirect_refused", "Redirects are not followed.", res.status);
    }

    const text = await readLimitedBody(res, FETCH_MAX_BYTES);
    if (res.status < 200 || res.status >= 300) {
      throw new SafeFetchError(
        "http_error",
        `Upstream returned HTTP ${res.status}.`,
        res.status,
      );
    }

    let body: unknown;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      throw new SafeFetchError("invalid_json", "Upstream response was not valid JSON.", res.status);
    }

    return { url: url.toString(), httpStatus: res.status, latencyMs, body };
  } catch (err) {
    if (err instanceof SafeFetchError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new SafeFetchError("timeout", `Request timed out after ${FETCH_TIMEOUT_MS}ms.`);
    }
    const message = err instanceof Error ? err.message : String(err);
    throw new SafeFetchError("network_error", message);
  } finally {
    clearTimeout(timer);
  }
}
