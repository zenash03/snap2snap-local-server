import { afterEach, describe, expect, it, vi } from "vitest";

import { cached, clearTtlCache } from "./ttl-cache.js";

afterEach(() => {
  clearTtlCache();
  vi.useRealTimers();
});

describe("cached", () => {
  it("returns cached value within TTL", async () => {
    let loads = 0;
    const load = async () => {
      loads += 1;
      return loads;
    };

    await expect(cached("k", 60_000, load)).resolves.toBe(1);
    await expect(cached("k", 60_000, load)).resolves.toBe(1);
    expect(loads).toBe(1);
  });

  it("reloads after TTL expires", async () => {
    vi.useFakeTimers();
    let loads = 0;
    const load = async () => {
      loads += 1;
      return loads;
    };

    await expect(cached("k", 1_000, load)).resolves.toBe(1);
    vi.advanceTimersByTime(1_001);
    await expect(cached("k", 1_000, load)).resolves.toBe(2);
    expect(loads).toBe(2);
  });

  it("coalesces concurrent misses into one loader call", async () => {
    let loads = 0;
    let resolveLoad!: (value: number) => void;
    const load = () =>
      new Promise<number>((resolve) => {
        loads += 1;
        resolveLoad = resolve;
      });

    const a = cached("k", 60_000, load);
    const b = cached("k", 60_000, load);
    resolveLoad(42);

    await expect(Promise.all([a, b])).resolves.toEqual([42, 42]);
    expect(loads).toBe(1);
  });
});
