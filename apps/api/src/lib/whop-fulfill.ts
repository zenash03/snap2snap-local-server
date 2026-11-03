import { eq } from "drizzle-orm";

import { db } from "@app/shared/db";
import { events } from "@app/shared/schema";

import { getMaxMediaCount } from "./event-limits.js";
import { refreshPlanCatalog } from "./plan-catalog.js";
import { WHOP_PLANS } from "./whop.js";

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

export function asString(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readPlan(value: unknown): "premium" | "pro" | null {
  return value === "premium" || value === "pro" ? value : null;
}

export function paymentRecordFromWhop(value: unknown) {
  const data = asRecord(value);
  if (!data) return null;
  if (asString(data.id)?.startsWith("pay_")) return data;

  const nested = asRecord(data.payment) ?? asRecord(data.data);
  if (nested && nested !== data && asString(nested.id)?.startsWith("pay_")) {
    return nested;
  }

  return null;
}

export function resolvePaidPlan(data: Record<string, unknown>) {
  const metadata = asRecord(data.metadata) ?? {};
  const fromMetadata = readPlan(metadata.plan);
  if (fromMetadata) return fromMetadata;

  const plan = asRecord(data.plan);
  const planId = asString(plan?.id) ?? asString(data.plan_id);

  if (planId && planId === WHOP_PLANS.premium) return "premium";
  if (planId && planId === WHOP_PLANS.pro) return "pro";

  return null;
}

export function isSucceededWhopPayment(data: Record<string, unknown>) {
  const status = asString(data.status);
  return status === "succeeded" || status === "paid" || Boolean(data.paid_at);
}

export async function markEventPaid(options: {
  eventId: string;
  plan: "premium" | "pro";
  checkoutConfigurationId: string | null;
  paymentId: string | null;
}) {
  await refreshPlanCatalog();
  const [updated] = await db
    .update(events)
    .set({
      plan: options.plan,
      paymentStatus: "paid",
      maxMediaCount: getMaxMediaCount({
        plan: options.plan,
        paymentStatus: "paid",
      }),
      whopCheckoutConfigurationId: options.checkoutConfigurationId,
      whopPaymentId: options.paymentId,
      paidAt: new Date(),
    })
    .where(eq(events.id, options.eventId))
    .returning();

  return updated ?? null;
}

export async function fulfillSucceededWhopPayment(
  data: Record<string, unknown>,
  options?: { expectedEventId?: string }
) {
  const metadata = asRecord(data.metadata) ?? {};
  const eventId = asString(metadata.eventId);
  const checkoutId = asString(data.checkout_configuration_id);
  const plan = resolvePaidPlan(data);

  if (!plan) {
    console.error("Whop payment is missing a resolvable plan");
    return null;
  }

  const [event] = eventId
    ? await db.select().from(events).where(eq(events.id, eventId))
    : checkoutId
      ? await db
          .select()
          .from(events)
          .where(eq(events.whopCheckoutConfigurationId, checkoutId))
      : [];

  if (!event) {
    console.error("Whop payment did not match an event");
    return null;
  }

  if (options?.expectedEventId && event.id !== options.expectedEventId) {
    console.error("Whop payment does not belong to this event");
    return null;
  }

  if (event.paymentStatus === "paid") {
    return event;
  }

  return markEventPaid({
    eventId: event.id,
    plan,
    checkoutConfigurationId: checkoutId ?? event.whopCheckoutConfigurationId,
    paymentId: asString(data.id),
  });
}
