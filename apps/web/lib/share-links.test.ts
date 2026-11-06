import { describe, expect, it } from "vitest";
import {
  canUseNativeShare,
  eventAnnouncement,
  eventPageUrl,
  gmailShareUrl,
  mailtoShareUrl,
  sharePlan,
  whatsAppShareUrl,
} from "./share-links";

describe("event announcement sharing", () => {
  const url = eventPageUrl("https://snap.example", "wedding-day");
  const message = eventAnnouncement("Garden Party", url);

  it("uses the public event path", () => {
    expect(url).toBe("https://snap.example/e/wedding-day");
    expect(message).toContain("Garden Party");
    expect(message).toContain(url);
  });

  it("encodes the WhatsApp text", () => {
    const shared = new URL(whatsAppShareUrl("Hello & welcome\nVisit: https://snap.example/e/a"));
    expect(shared.origin + shared.pathname).toBe("https://wa.me/");
    expect(shared.searchParams.get("text")).toBe("Hello & welcome\nVisit: https://snap.example/e/a");
  });

  it("encodes the email subject and body", () => {
    const href = mailtoShareUrl("You're invited to A & B", "Line 1\nVisit: https://snap.example/e/a");
    const params = new URLSearchParams(href.slice("mailto:?".length));
    expect(params.get("subject")).toBe("You're invited to A & B");
    expect(params.get("body")).toContain("https://snap.example/e/a");
  });

  it("encodes the Gmail compose URL", () => {
    const shared = new URL(gmailShareUrl("Hello there", "A & B\nhttps://snap.example/e/a"));
    expect(shared.origin + shared.pathname).toBe("https://mail.google.com/mail/");
    expect(shared.searchParams.get("su")).toBe("Hello there");
    expect(shared.searchParams.get("body")).toContain("A & B");
    expect(shared.searchParams.get("view")).toBe("cm");
  });

  it("falls back when native sharing is unavailable", () => {
    expect(canUseNativeShare(undefined)).toBe(false);
    expect(canUseNativeShare({ share: () => undefined })).toBe(true);
    expect(sharePlan(false).fallback).toContain("copy-link");
  });
});