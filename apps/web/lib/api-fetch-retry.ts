import { ApiError, API_URL } from "./api";
import { getToken, logoutAndRedirectToLogin } from "./auth";

function isLoginAuthPath(path: string) {
  return (
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/google")
  );
}

function isPublicApiPath(path: string) {
  return (
    path.startsWith("/e/") ||
    path.startsWith("/public") ||
    path.startsWith("/qr") ||
    path.startsWith("/health") ||
    path.startsWith("/webhooks")
  );
}

function endSessionIfUnauthorized(path: string, error: ApiError) {
  if (error.status !== 401) return;
  if (isLoginAuthPath(path) || isPublicApiPath(path)) return;
  logoutAndRedirectToLogin();
}

async function readApiErrorResponse(res: Response) {
  let message = `API error ${res.status}`;

  try {
    const body = (await res.json()) as { error?: string };
    if (body.error) message = body.error;
  } catch {
    // ignore non-json error bodies
  }

  return new ApiError(res.status, message);
}

function galleryTokenForPath(path: string): string | null {
  if (typeof window === "undefined") return null;
  const match = path.match(/^\/e\/([^/?]+)/);
  if (!match) return null;
  return sessionStorage.getItem(`gallery_unlock_${match[1]}`);
}

function buildApiHeaders(path: string, options: RequestInit) {
  const token = getToken();

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
    "Content-Type": options.body
      ? "application/json"
      : (options.headers as Record<string, string> | undefined)?.["Content-Type"] ?? "",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const galleryToken = galleryTokenForPath(path);
  if (galleryToken) {
    headers["X-Gallery-Token"] = galleryToken;
  }

  return headers;
}

function retryAfterMs(res: Response): number {
  const header = res.headers.get("Retry-After");
  if (!header) return 2000;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(60_000, Math.max(500, seconds * 1000));
  }
  const dateMs = Date.parse(header);
  if (!Number.isNaN(dateMs)) {
    return Math.min(60_000, Math.max(500, dateMs - Date.now()));
  }
  return 2000;
}

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

type ApiFetchRetryOptions = {
  /** Extra attempts after the first failure (429 only). Default 4. */
  maxRetries?: number;
};

/**
 * Same as apiFetch, but retries on HTTP 429 using Retry-After (or a short backoff).
 */
export async function apiFetchWithRetry<T = unknown>(
  path: string,
  options: RequestInit = {},
  retryOptions: ApiFetchRetryOptions = {}
): Promise<T> {
  const maxRetries = retryOptions.maxRetries ?? 4;
  let attempt = 0;

  while (true) {
    const headers = buildApiHeaders(path, options);
    let res: Response;

    try {
      res = await fetch(`${API_URL}${path}`, { ...options, headers });
    } catch {
      throw new ApiError(502, "Unable to connect to the API. Check that it is running.");
    }

    if (res.status === 429 && attempt < maxRetries) {
      const delay = retryAfterMs(res);
      attempt += 1;
      await wait(delay);
      continue;
    }

    if (!res.ok) {
      const error = await readApiErrorResponse(res);
      endSessionIfUnauthorized(path, error);
      throw error;
    }

    return res.json() as Promise<T>;
  }
}

export type ClientLogPayload = {
  category: "guest_upload";
  message: string;
  eventSlug?: string;
  statusCode?: number;
  step?: "presign" | "storage" | "register";
};

/** Fire-and-forget client error report for admin system logs. */
export function reportClientLog(payload: ClientLogPayload) {
  if (typeof window === "undefined") return;

  void fetch(`${API_URL}/public/client-logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {
    // ignore reporting failures
  });
}
