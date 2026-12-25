import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

/**
 * False during the server render and the first client render (so markup
 * matches), true once the page is running in the browser.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );
}
