import { describe, expect, it } from "vitest";
import {
  DOWNLOAD_TICKET_TTL_MS,
  SIGNED_DOWNLOAD_EXPIRES_IN,
} from "./download-ticket-policy.js";

describe("download tickets", () => {
  it("expires unused tickets in two minutes", () => {
    expect(DOWNLOAD_TICKET_TTL_MS).toBe(2 * 60 * 1000);
  });

  it("exchanges a used ticket for a one-minute storage URL", () => {
    expect(SIGNED_DOWNLOAD_EXPIRES_IN).toBe(60);
  });
});
