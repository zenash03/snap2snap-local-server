import { Hono } from "hono";
import { and, eq, ne } from "drizzle-orm";

import { db } from "@app/shared/db";
import { events } from "@app/shared/schema";
import { getMaxMediaCount } from "../lib/event-limits.js";
import { refreshPlanCatalog } from "../lib/plan-catalog.js";
import { unwrapWhopWebhook } from "../lib/whop-webhook.js";
import {
  asRecord,
  asString,
  fulfillSucceededWhopPayment,
  paymentRecordFromWhop,
} from "../lib/whop-fulfill.js";

const WEBHOOK_SECRET = process.env.WHOP_WEBHOOK_SECRET;

if (!WEBHOOK_SECRET) {
  throw new Error("WHOP_WEBHOOK_SECRET is not configured");
}

export const whopWebhookRoutes = new Hono().post("/whop", async (c) => {
  const rawBody = await c.req.text();
  const headers = {
    "webhook-id": c.req.header("webhook-id"),
    "webhook-timestamp": c.req.header("webhook-timestamp"),
    "webhook-signature": c.req.header("webhook-signature"),
  };

  let webhookEvent: ReturnType<typeof unwrapWhopWebhook>;

  try {
    webhookEvent = unwrapWhopWebhook(rawBody, headers, WEBHOOK_SECRET);
  } catch (error) {
    console.error("Invalid Whop webhook signature", error);
    return c.json({ error: "Invalid webhook signature" }, 400);
  }

  const eventType = webhookEvent.type ?? webhookEvent.action;

  try {
    switch (eventType) {
      case "payment.succeeded": {
        const data = paymentRecordFromWhop(webhookEvent.data) ?? asRecord(webhookEvent.data);

        if (!data) {
          break;
        }

        const updated = await fulfillSucceededWhopPayment(data);

        if (!updated) {
          console.error("Payment webhook is missing valid metadata");
        }

        break;
      }

      case "payment.failed": {
        const data = paymentRecordFromWhop(webhookEvent.data) ?? asRecord(webhookEvent.data);

        if (!data) {
          break;
        }

        const eventId = asString(asRecord(data.metadata)?.eventId);
        const checkoutId = asString(data.checkout_configuration_id);

        if (eventId) {
          await db
            .update(events)
            .set({
              paymentStatus: "failed",
              whopCheckoutConfigurationId: null,
            })
            .where(
              and(eq(events.id, eventId), ne(events.paymentStatus, "paid"))
            );
        } else if (checkoutId) {
          await db
            .update(events)
            .set({
              paymentStatus: "failed",
              whopCheckoutConfigurationId: null,
            })
            .where(
              and(
                eq(events.whopCheckoutConfigurationId, checkoutId),
                ne(events.paymentStatus, "paid")
              )
            );
        }

        break;
      }

      case "payment.canceled": {
        const data = paymentRecordFromWhop(webhookEvent.data) ?? asRecord(webhookEvent.data);

        if (!data) {
          break;
        }

        const eventId = asString(asRecord(data.metadata)?.eventId);
        const checkoutId = asString(data.checkout_configuration_id);

        if (eventId) {
          await db
            .update(events)
            .set({
              paymentStatus: "free",
              whopCheckoutConfigurationId: null,
            })
            .where(
              and(eq(events.id, eventId), ne(events.paymentStatus, "paid"))
            );
        } else if (checkoutId) {
          await db
            .update(events)
            .set({
              paymentStatus: "free",
              whopCheckoutConfigurationId: null,
            })
            .where(
              and(
                eq(events.whopCheckoutConfigurationId, checkoutId),
                ne(events.paymentStatus, "paid")
              )
            );
        }

        break;
      }

      case "refund.created": {
        const data = asRecord(webhookEvent.data);
        const payment = asRecord(data?.payment);
        const paymentId =
          asString(payment?.id) ?? asString(data?.payment_id);

        if (paymentId) {
          await refreshPlanCatalog();
          await db
            .update(events)
            .set({
              plan: "free",
              paymentStatus: "refunded",
              maxMediaCount: getMaxMediaCount({
                plan: "free",
                paymentStatus: "refunded",
              }),
              paidAt: null,
              whopPaymentId: null,
              protected: false,
              protectedPasswordHash: null,
              povEnabled: false,
              povMaxPerGuest: 0,
              povRevealAt: null,
            })
            .where(eq(events.whopPaymentId, paymentId));
        }

        break;
      }

      default:
        break;
    }

    return c.json({ received: true });
  } catch (error) {
    console.error("Whop webhook processing failed", error);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});
