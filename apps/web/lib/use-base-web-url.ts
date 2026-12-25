"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

/** This site's origin: the configured URL on the server, the real one in the browser. */
export function useBaseWebUrl(): string {
  return useSyncExternalStore(
    subscribeNever,
    () => window.location.origin,
    () => process.env.NEXT_PUBLIC_BASE_WEB_URL ?? "http://localhost:3000"
  );
}
