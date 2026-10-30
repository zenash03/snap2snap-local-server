import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { sign } from "hono/jwt";
import { eq, count } from "drizzle-orm";
import { OAuth2Client } from "google-auth-library";
import { db } from "@app/shared/db";
import { organizers, events } from "@app/shared/schema";
import { googleAuthSchema } from "@app/shared/validators";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET!;

export const googleAuthRoutes = new Hono().post(
  "/google",
  zValidator("json", googleAuthSchema),
  async (c) => {
    const { idToken } = c.req.valid("json");

    if (!process.env.GOOGLE_CLIENT_ID) {
      console.error("GOOGLE_CLIENT_ID is not set");
      return c.json({ error: "Google sign-in is not configured" }, 500);
    }

    // Verify the token with Google — this throws if invalid/expired
    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch (err) {
      console.error("Google token verification failed", err);
      return c.json({ error: "Invalid Google token" }, 401);
    }

    if (!payload?.email || !payload.sub) {
      return c.json({ error: "Google account has no email" }, 400);
    }

    try {
      // Find existing organizer or create a new one
      let [organizer] = await db
        .select()
        .from(organizers)
        .where(eq(organizers.email, payload.email));

      if (!organizer) {
        [organizer] = await db
          .insert(organizers)
          .values({
            email: payload.email,
            googleId: payload.sub,
            name: payload.name ?? null,
          })
          .returning();
      } else if (!organizer.googleId) {
        // Existing email/password account — link Google to it
        [organizer] = await db
          .update(organizers)
          .set({
            googleId: payload.sub,
            ...(!organizer.name && payload.name ? { name: payload.name } : {}),
          })
          .where(eq(organizers.id, organizer.id))
          .returning();
      }

      const token = await sign(
        { sub: organizer.id, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 },
        JWT_SECRET
      );

      const [eventCountRow] = await db
        .select({ count: count() })
        .from(events)
        .where(eq(events.organizerId, organizer.id));

      const isNewAccount =
        !organizer.onboardingCompleted && (eventCountRow?.count ?? 0) === 0;

      return c.json({
        token,
        organizer: {
          id: organizer.id,
          email: organizer.email,
          name: organizer.name ?? null,
          onboardingCompleted: organizer.onboardingCompleted,
        },
        needsOnboarding: isNewAccount,
      });
    } catch (err) {
      console.error("Google sign-in failed", err);
      return c.json({ error: "Google sign-in failed" }, 500);
    }
  }
);