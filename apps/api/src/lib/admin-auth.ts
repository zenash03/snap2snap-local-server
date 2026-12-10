import type { Context } from "hono";
import { eq } from "drizzle-orm";
import { db } from "@app/shared/db";
import { organizers } from "@app/shared/schema";

export function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** Checks that the signed-in organizer is an admin (their email is in ADMIN_EMAILS). */
export async function requireAdmin(c: Context) {
  const { sub } = c.get("jwtPayload") as { sub: string };
  const [organizer] = await db
    .select({
      id: organizers.id,
      email: organizers.email,
      name: organizers.name,
    })
    .from(organizers)
    .where(eq(organizers.id, sub));

  if (!organizer) {
    return {
      ok: false as const,
      error: c.json({ error: "Organizer not found" }, 401),
    };
  }

  if (!adminEmails().includes(organizer.email.toLowerCase())) {
    return {
      ok: false as const,
      error: c.json({ error: "Admin access required" }, 403),
    };
  }

  return { ok: true as const, admin: organizer };
}
