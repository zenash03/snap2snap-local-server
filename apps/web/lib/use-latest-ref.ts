import { useLayoutEffect, useRef } from "react";

/**
 * A ref that always holds the latest value, for timers and callbacks that
 * must read current props without restarting. Updated after each render
 * (before other effects run), never during it.
 */
export function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
