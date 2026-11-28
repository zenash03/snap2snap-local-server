import { loadApiEnv } from "../lib/load-api-env.js";

loadApiEnv();

const { and, eq, isNull, or } = await import("drizzle-orm");
const { db } = await import("@app/shared/db");
const { media } = await import("@app/shared/schema");
const { generatePhotoVariants, isPhotoMime } = await import("../lib/media-thumbnail.js");

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Check apps/api/.env");
  }

  const rows = await db
    .select({
      id: media.id,
      storageKey: media.storageKey,
      mimeType: media.mimeType,
      type: media.type,
    })
    .from(media)
    .where(
      and(
        eq(media.type, "photo"),
        or(isNull(media.thumbnailKey), isNull(media.previewKey))
      )
    );

  let done = 0;
  let failed = 0;

  for (const row of rows) {
    if (!isPhotoMime(row.mimeType)) continue;

    const variants = await generatePhotoVariants(row.storageKey);
    if (variants.originalMissing) {
      await db.delete(media).where(eq(media.id, row.id));
      continue;
    }
    if (!variants.thumbnailKey && !variants.previewKey) {
      failed += 1;
      continue;
    }

    await db
      .update(media)
      .set({
        thumbnailKey: variants.thumbnailKey,
        previewKey: variants.previewKey,
      })
      .where(eq(media.id, row.id));
    done += 1;
    console.log(`Variants ${done}/${rows.length}: ${row.id}`);
  }

  console.log(`Finished. Created ${done}, failed ${failed}, skipped ${rows.length - done - failed}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
