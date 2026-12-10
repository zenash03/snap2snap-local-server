import { describe, expect, it } from "vitest";
import type { events } from "@app/shared/schema";
import {
  addOneMonth,
  canPurchasePlan,
  canUseFeature,
  effectiveTemplate,
  effectiveUploadsDeadline,
  EVENT_LIMITS,
  getInitialMediaStatus,
  getMaxMediaCount,
  guestUploadsOpen,
  hasPaidPlan,
  setActivePlanCatalog,
} from "./event-limits.js";

type EventRow = typeof events.$inferSelect;

function event(overrides: Partial<EventRow> = {}): EventRow {
  return {
    plan: "free",
    paymentStatus: "free",
    ...overrides,
  } as EventRow;
}

describe("canPurchasePlan", () => {
  it("allows a paid plan when the event is unpaid", () => {
    expect(canPurchasePlan(event({ plan: "free", paymentStatus: "free" }), "premium")).toBe(
      true
    );
  });

  it("blocks another purchase after the event is paid", () => {
    expect(
      canPurchasePlan(event({ plan: "premium", paymentStatus: "paid" }), "pro")
    ).toBe(false);
    expect(
      canPurchasePlan(event({ plan: "premium", paymentStatus: "paid" }), "premium")
    ).toBe(false);
  });
});

describe("hasPaidPlan", () => {
  it("is true only for paid premium or pro events", () => {
    expect(hasPaidPlan(event({ plan: "premium", paymentStatus: "paid" }))).toBe(
      true
    );
    expect(hasPaidPlan(event({ plan: "pro", paymentStatus: "paid" }))).toBe(true);
    expect(hasPaidPlan(event({ plan: "free", paymentStatus: "paid" }))).toBe(
      false
    );
    expect(
      hasPaidPlan(event({ plan: "premium", paymentStatus: "pending" }))
    ).toBe(false);
  });
});

describe("canUseFeature", () => {
  it("blocks every feature on the free plan", () => {
    expect(canUseFeature(event(), "moderation")).toBe(false);
    expect(canUseFeature(event(), "photoWall")).toBe(false);
    expect(canUseFeature(event(), "deleteAll")).toBe(false);
  });

  it("blocks features until the event is paid", () => {
    expect(
      canUseFeature(event({ plan: "premium", paymentStatus: "pending" }), "moderation")
    ).toBe(false);
  });

  it("allows premium features after payment", () => {
    const paidPremium = event({ plan: "premium", paymentStatus: "paid" });
    expect(canUseFeature(paidPremium, "moderation")).toBe(true);
    expect(canUseFeature(paidPremium, "zipDownload")).toBe(true);
    expect(canUseFeature(paidPremium, "guestLikes")).toBe(true);
    expect(canUseFeature(paidPremium, "photoWall")).toBe(true);
    expect(canUseFeature(paidPremium, "deleteAll")).toBe(true);
    expect(canUseFeature(paidPremium, "pov")).toBe(false);
  });

  it("allows pro-only features after payment", () => {
    const paidPro = event({ plan: "pro", paymentStatus: "paid" });
    expect(canUseFeature(paidPro, "pov")).toBe(true);
    expect(canUseFeature(paidPro, "revealDate")).toBe(true);
    expect(canUseFeature(paidPro, "deleteAll")).toBe(true);
  });
});

describe("getMaxMediaCount", () => {
  it("uses the free cap when the event is not paid", () => {
    expect(
      getMaxMediaCount(event({ plan: "pro", paymentStatus: "pending" }))
    ).toBe(EVENT_LIMITS.free.maxMediaCount);
  });

  it("uses the plan cap after payment", () => {
    expect(
      getMaxMediaCount(event({ plan: "pro", paymentStatus: "paid" }))
    ).toBe(EVENT_LIMITS.pro.maxMediaCount);
  });
});

describe("plan catalog", () => {
  it("lets a saved plan turn a feature off", () => {
    setActivePlanCatalog({
      pro: { ...EVENT_LIMITS.pro, zipDownload: false },
    });
    const paidPro = event({ plan: "pro", paymentStatus: "paid" });
    expect(canUseFeature(paidPro, "zipDownload")).toBe(false);
    expect(canUseFeature(paidPro, "pov")).toBe(true);
    setActivePlanCatalog(null);
  });

  it("lets a saved free plan turn a feature on", () => {
    setActivePlanCatalog({
      free: { ...EVENT_LIMITS.free, zipDownload: true },
    });
    expect(canUseFeature(event({ plan: "free", paymentStatus: "free" }), "zipDownload")).toBe(
      true
    );
    setActivePlanCatalog(null);
  });

  it("lets admin enable live photo wall on free, or turn it off on premium", () => {
    expect(canUseFeature(event(), "photoWall")).toBe(false);
    setActivePlanCatalog({
      free: { ...EVENT_LIMITS.free, photoWall: true },
      premium: { ...EVENT_LIMITS.premium, photoWall: false },
    });
    expect(canUseFeature(event({ plan: "free", paymentStatus: "free" }), "photoWall")).toBe(
      true
    );
    expect(
      canUseFeature(event({ plan: "premium", paymentStatus: "paid" }), "photoWall")
    ).toBe(false);
    expect(
      canUseFeature(event({ plan: "premium", paymentStatus: "pending" }), "photoWall")
    ).toBe(false);
    setActivePlanCatalog(null);
  });
});

describe("upload window", () => {
  const createdAt = new Date("2026-01-15T00:00:00.000Z");

  it("defaults to one month and never extends past it", () => {
    expect(
      effectiveUploadsDeadline({ createdAt, uploadsDeadline: null }).toISOString()
    ).toBe(addOneMonth(createdAt).toISOString());
    expect(
      effectiveUploadsDeadline({
        createdAt,
        uploadsDeadline: new Date("2026-06-01T00:00:00.000Z"),
      }).toISOString()
    ).toBe(addOneMonth(createdAt).toISOString());
  });

  it("uses the plan window counted from the event date", () => {
    setActivePlanCatalog({
      premium: { ...EVENT_LIMITS.premium, uploadWindowMonths: 3 },
    });
    const eventDate = new Date("2026-11-23T00:00:00.000Z");
    expect(
      effectiveUploadsDeadline({
        createdAt,
        eventDate,
        uploadsDeadline: new Date("2027-06-01T00:00:00.000Z"),
        plan: "premium",
        paymentStatus: "paid",
      }).toISOString()
    ).toBe(new Date("2027-02-23T00:00:00.000Z").toISOString());
    setActivePlanCatalog(null);
  });

  it("keeps an earlier due date chosen by the organizer", () => {
    const sooner = new Date("2026-01-20T00:00:00.000Z");
    expect(
      effectiveUploadsDeadline({ createdAt, uploadsDeadline: sooner }).toISOString()
    ).toBe(sooner.toISOString());
  });

  it("closes uploads after the due date", () => {
    const uploadsDeadline = new Date("2026-01-20T00:00:00.000Z");
    const subject = { createdAt, uploadsDeadline, uploadsEnabled: true };
    expect(guestUploadsOpen(subject, new Date("2026-01-19T00:00:00.000Z"))).toBe(true);
    expect(guestUploadsOpen(subject, new Date("2026-01-21T00:00:00.000Z"))).toBe(false);
  });
});

describe("getInitialMediaStatus", () => {
  it("approves uploads when review is off", () => {
    expect(getInitialMediaStatus(event())).toBe("approved");
    expect(
      getInitialMediaStatus(event({ plan: "premium", paymentStatus: "paid" }))
    ).toBe("approved");
    expect(
      getInitialMediaStatus(
        event({
          plan: "premium",
          paymentStatus: "paid",
          requireMediaApproval: false,
        })
      )
    ).toBe("approved");
  });

  it("does not queue review on free or unpaid events", () => {
    expect(
      getInitialMediaStatus(event({ requireMediaApproval: true }))
    ).toBe("approved");
    expect(
      getInitialMediaStatus(
        event({
          plan: "premium",
          paymentStatus: "pending",
          requireMediaApproval: true,
        })
      )
    ).toBe("approved");
  });

  it("queues review when a paid plan has approval turned on", () => {
    expect(
      getInitialMediaStatus(
        event({
          plan: "premium",
          paymentStatus: "paid",
          requireMediaApproval: true,
        })
      )
    ).toBe("pending");
    expect(
      getInitialMediaStatus(
        event({
          plan: "pro",
          paymentStatus: "paid",
          requireMediaApproval: true,
        })
      )
    ).toBe("pending");
  });
});

describe("effectiveTemplate", () => {
  it("keeps classic on every plan", () => {
    expect(effectiveTemplate(event({ template: "classic" }))).toBe("classic");
    expect(effectiveTemplate(event({ template: undefined as unknown as string }))).toBe("classic");
  });

  it("gives other templates to paid Premium and Pro events only", () => {
    expect(effectiveTemplate(event({ template: "elegant" }))).toBe("classic");
    expect(effectiveTemplate(event({ template: "elegant", plan: "premium", paymentStatus: "paid" }))).toBe(
      "elegant"
    );
    expect(effectiveTemplate(event({ template: "party", plan: "pro", paymentStatus: "paid" }))).toBe("party");
  });

  it("falls back to classic while a paid plan is unpaid or refunded", () => {
    expect(effectiveTemplate(event({ template: "elegant", plan: "pro", paymentStatus: "pending" }))).toBe(
      "classic"
    );
    expect(effectiveTemplate(event({ template: "elegant", plan: "pro", paymentStatus: "refunded" }))).toBe(
      "classic"
    );
  });
});
