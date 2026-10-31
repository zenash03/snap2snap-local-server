import { apiFetch } from "@/lib/api";

const inflightGet = new Map<string, Promise<unknown>>();

export function adminApiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    return apiFetch<T>(path, options);
  }

  const existing = inflightGet.get(path);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = apiFetch<T>(path, options).finally(() => {
    if (inflightGet.get(path) === promise) {
      inflightGet.delete(path);
    }
  });

  inflightGet.set(path, promise);
  return promise;
}
