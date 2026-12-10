/**
 * Creates (or recreates) a demo organizer and event for local testing, with a
 * gallery of sample photos so the guest page, collage studio, likes and
 * slideshow have something to show.
 *
 *   pnpm --filter @app/api seed:demo
 *
 * Reads apps/api/.env. Photos are uploaded to R2 when R2_* is set; without it
 * the event is created with an empty gallery (guest uploads need R2 too).
 * Running it again deletes the previous demo event and starts fresh.
 */
import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadApiEnv } from "../lib/load-api-env.js";

loadApiEnv();

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const apiEnvPath = path.resolve(scriptDir, "../../.env");
const rootEnvPath = path.resolve(scriptDir, "../../../../.env");

/** Fall back to the repository's root .env for anything apps/api/.env does not set. */
function loadEnvFile(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile(rootEnvPath);

if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set.\n" +
      `Checked:\n  ${apiEnvPath}${existsSync(apiEnvPath) ? "" : " (missing)"}\n  ${rootEnvPath}${existsSync(rootEnvPath) ? "" : " (missing)"}\n` +
      "Add a line like DATABASE_URL=postgresql://user:password@localhost:5432/event_photos to one of them."
  );
  process.exit(1);
}

const { eq } = await import("drizzle-orm");
const { db } = await import("@app/shared/db");
const { events, media, organizers } = await import("@app/shared/schema");
const { hashPassword } = await import("../lib/password.js");

const DEMO_ORGANIZER_EMAIL = process.env.DEMO_ORGANIZER_EMAIL ?? "demo@snap2snap.test";
const DEMO_ORGANIZER_PASSWORD = process.env.DEMO_ORGANIZER_PASSWORD ?? "demo-password-123";
const DEMO_EVENT_SLUG = process.env.DEMO_EVENT_SLUG ?? "demo-wedding";

const GUESTS = ["Maya", "Jordan", "Priya", "Leo", "Sam", "Aisha", "Tom", "Nina", "Kai"];
const CAPTIONS = [
  "First look!",
  "The dance floor was on fire",
  "Best table in the house",
  null,
  "Cheers to the happy couple",
  null,
  "Golden hour vibes",
  "Speeches had everyone in tears",
  null,
];

const sampleDir = path.resolve(scriptDir, "../../../web/public/images");

function r2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
}

async function loadSamplePhotos() {
  const files = (await readdir(sampleDir))
    .filter((name) => /\.(webp|jpe?g|png)$/i.test(name))
    .sort();
  return Promise.all(files.map(async (name) => ({ name, bytes: await readFile(path.join(sampleDir, name)) })));
}

async function removeExistingDemoEvent(useR2: boolean) {
  const [existing] = await db
    .select({ id: events.id, coverImageKey: events.coverImageKey })
    .from(events)
    .where(eq(events.slug, DEMO_EVENT_SLUG));
  if (!existing) return;

  if (useR2) {
    const { deleteR2Object, purgeR2Prefix } = await import("../lib/media-storage.js");
    await purgeR2Prefix(`events/${existing.id}/`).catch((error) =>
      console.warn("Could not clean old demo files from R2:", error instanceof Error ? error.message : error)
    );
    if (existing.coverImageKey) await deleteR2Object(existing.coverImageKey).catch(() => undefined);
  }
  // Media, likes and other rows cascade with the event.
  await db.delete(events).where(eq(events.id, existing.id));
  console.log(`Removed the previous demo event (${DEMO_EVENT_SLUG}).`);
}

async function upsertOrganizer() {
  const passwordHash = hashPassword(DEMO_ORGANIZER_PASSWORD);
  const [row] = await db
    .insert(organizers)
    .values({
      email: DEMO_ORGANIZER_EMAIL,
      name: "Demo Organizer",
      passwordHash,
      onboardingCompleted: true,
    })
    .onConflictDoUpdate({
      target: organizers.email,
      set: { passwordHash, onboardingCompleted: true },
    })
    .returning({ id: organizers.id });
  return row.id;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Check apps/api/.env");
  }

  const useR2 = r2Configured();
  await removeExistingDemoEvent(useR2);
  const organizerId = await upsertOrganizer();

  const today = new Date();
  today.setHours(12, 0, 0, 0);

  const [event] = await db
    .insert(events)
    .values({
      slug: DEMO_EVENT_SLUG,
      name: "Anna & Ben's Wedding (Demo)",
      category: "wedding",
      eventDate: today,
      organizerId,
      description: "A demo event for testing the guest gallery and collage studio.",
      hashtag: "#AnnaAndBenDemo",
      uploadsEnabled: true,
      guestDownloadsEnabled: true,
      requireMediaApproval: false,
      maxMediaCount: 500,
      backgroundVariant: "dark",
      template: "elegant",
      coverLayout: "banner",
      coverOverlay: "gradient",
      plan: "pro",
      paymentStatus: "paid",
      paidAt: new Date(),
    })
    .returning({ id: events.id });

  let photoCount = 0;
  if (useR2) {
    const sharp = (await import("sharp")).default;
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const { r2, R2_BUCKET } = await import("../lib/r2.js");
    const { mediaKeyPrefix } = await import("../lib/guest-upload-rules.js");
    const { previewStorageKey, thumbnailStorageKey } = await import("../lib/media-thumbnail.js");

    const put = (key: string, body: Buffer) =>
      r2.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: body, ContentType: "image/jpeg" }));
    const toJpeg = (bytes: Buffer, width: number, quality: number) =>
      sharp(bytes).rotate().resize({ width, withoutEnlargement: true }).jpeg({ quality, mozjpeg: true }).toBuffer();

    const samples = await loadSamplePhotos();
    for (const [index, sample] of samples.entries()) {
      const original = await toJpeg(sample.bytes, 2400, 88);
      const storageKey = `${mediaKeyPrefix(event.id)}demo-${index + 1}.jpg`;
      const thumbnailKey = thumbnailStorageKey(storageKey);
      const previewKey = previewStorageKey(storageKey);
      await Promise.all([
        put(storageKey, original),
        put(thumbnailKey, await toJpeg(sample.bytes, 640, 80)),
        put(previewKey, await toJpeg(sample.bytes, 1280, 82)),
      ]);

      await db.insert(media).values({
        eventId: event.id,
        storageKey,
        thumbnailKey,
        previewKey,
        type: "photo",
        mimeType: "image/jpeg",
        fileSize: original.length,
        guestName: GUESTS[index % GUESTS.length],
        guestId: `demo-guest-${(index % GUESTS.length) + 1}`,
        caption: CAPTIONS[index % CAPTIONS.length],
        likesCount: (index * 7) % 23,
        status: "approved",
        // Spread uploads over the last few hours so ordering looks natural.
        createdAt: new Date(Date.now() - (samples.length - index) * 17 * 60 * 1000),
      });

      if (index === 0) {
        const coverKey = `events/${event.id}/cover-demo.jpg`;
        await put(coverKey, original);
        await db.update(events).set({ coverImageKey: coverKey }).where(eq(events.id, event.id));
      }
      photoCount += 1;
      console.log(`  uploaded ${sample.name}`);
    }
  }

  const webUrl = (process.env.BASE_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
  console.log("\nDemo event ready");
  console.log(`  Guest page:  ${webUrl}/e/${DEMO_EVENT_SLUG}`);
  console.log(`  Organizer:   ${DEMO_ORGANIZER_EMAIL} / ${DEMO_ORGANIZER_PASSWORD}`);
  console.log(`  Photos:      ${photoCount}`);
  if (!useR2) {
    console.log(
      "\n  R2 is not configured in apps/api/.env, so the gallery is empty and guest uploads" +
        "\n  will fail. Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and" +
        "\n  R2_BUCKET_NAME, then run this again to get sample photos."
    );
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
