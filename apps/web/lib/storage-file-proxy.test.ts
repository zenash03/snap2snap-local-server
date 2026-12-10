import { describe, expect, it } from "vitest";
import { localStorageOrigins } from "./storage-file-proxy";

describe("localStorageOrigins", () => {
  it("maps public origins to internal ones", () => {
    const map = localStorageOrigins("http://localhost:8333=http://storage:8333, http://127.0.0.1:9000");
    expect(map.get("http://localhost:8333")).toBe("http://storage:8333");
    expect(map.get("http://127.0.0.1:9000")).toBe("http://127.0.0.1:9000");
  });

  it("is empty when unset and ignores malformed entries", () => {
    expect(localStorageOrigins("").size).toBe(0);
    expect(localStorageOrigins("not a url=also bad").size).toBe(0);
  });
});
