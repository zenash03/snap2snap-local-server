/**
 * Streams a signed R2 object through this app so the browser can read it
 * same-origin (zip downloads, drawing album photos on a canvas). Only R2
 * hosts are allowed, so it cannot be used as an open proxy.
 */
function allowedStorageHost(hostname: string) {
  return hostname.endsWith(".r2.cloudflarestorage.com") || hostname.endsWith(".r2.dev");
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

  if (target.protocol !== "https:" || !allowedStorageHost(target.hostname)) {
    return new Response("Bad request", { status: 400 });
  }

  const upstream = await fetch(target);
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
