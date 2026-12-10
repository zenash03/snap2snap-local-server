import http from "node:http";
import { Readable } from "node:stream";

/**
 * Streams a signed storage object through this app so the browser can read it
 * same-origin (zip downloads, drawing album photos on a canvas). Only R2 hosts,
 * plus any local store listed in STORAGE_PROXY_ORIGINS, are allowed, so it
 * cannot be used as an open proxy.
 */
function allowedStorageHost(hostname: string) {
  return hostname.endsWith(".r2.cloudflarestorage.com") || hostname.endsWith(".r2.dev");
}

/**
 * Local S3-compatible stores (the Docker setup), as "public=internal" pairs,
 * comma-separated, e.g. "http://localhost:8333=http://storage:8333". The public
 * origin is what signed URLs contain; the internal one is how this server
 * reaches the store from inside its container.
 */
export function localStorageOrigins(value = process.env.STORAGE_PROXY_ORIGINS ?? "") {
  const map = new Map<string, string>();
  for (const pair of value.split(",")) {
    const [publicOrigin, internalOrigin] = pair.split("=").map((part) => part?.trim());
    if (!publicOrigin) continue;
    try {
      map.set(new URL(publicOrigin).origin, new URL(internalOrigin || publicOrigin).origin);
    } catch {
      // Ignore malformed entries.
    }
  }
  return map;
}

/**
 * Fetches from the internal address while keeping the public Host header:
 * presigned URLs sign the host, and fetch() does not allow overriding it.
 */
function fetchKeepingHost(target: URL, internalOrigin: string) {
  const internal = new URL(internalOrigin);
  return new Promise<Response>((resolve, reject) => {
    const req = http.request(
      {
        protocol: internal.protocol,
        hostname: internal.hostname,
        port: internal.port || 80,
        path: `${target.pathname}${target.search}`,
        method: "GET",
        headers: { host: target.host },
      },
      (res) => {
        const headers = new Headers();
        for (const name of ["content-type", "content-length"]) {
          const value = res.headers[name];
          if (typeof value === "string") headers.set(name, value);
        }
        resolve(
          new Response(Readable.toWeb(res) as ReadableStream, {
            status: res.statusCode ?? 502,
            headers,
          })
        );
      }
    );
    req.on("error", reject);
    req.end();
  });
}

export async function proxyStorageFile(request: Request) {
  let urlValue = "";
  try {
    const body = (await request.json()) as { url?: unknown };
    urlValue = typeof body.url === "string" ? body.url : "";
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(urlValue);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const internalOrigin = localStorageOrigins().get(target.origin);
  const allowed =
    internalOrigin !== undefined ||
    (target.protocol === "https:" && allowedStorageHost(target.hostname));
  if (!allowed) {
    return new Response("Bad request", { status: 400 });
  }

  let upstream: Response;
  try {
    upstream =
      internalOrigin && internalOrigin !== target.origin
        ? await fetchKeepingHost(target, internalOrigin)
        : await fetch(target);
  } catch {
    return new Response("Download failed", { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response("Download failed", { status: 502 });
  }

  const headers = new Headers();
  const contentType = upstream.headers.get("Content-Type");
  const contentLength = upstream.headers.get("Content-Length");
  if (contentType) headers.set("Content-Type", contentType);
  if (contentLength) headers.set("Content-Length", contentLength);
  return new Response(upstream.body, { status: 200, headers });
}
