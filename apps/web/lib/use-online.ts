import { useEffect, useSyncExternalStore } from "react";
import { useLatestRef } from "@/lib/use-latest-ref";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Whether the browser thinks it has a connection (true on the server). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/** Runs `callback` each time the connection comes back. */
export function useOnReconnect(callback: () => void) {
  const latest = useLatestRef(callback);
  useEffect(() => {
    const onOnline = () => latest.current();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [latest]);
}
