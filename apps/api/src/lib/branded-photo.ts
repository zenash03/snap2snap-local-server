import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db } from "@app/shared/db";
import { media } from "@app/shared/schema";
import { brandedStorageKey, showSnapAttribution } from "./competition-rules.js";
import { previewStorageKey } from "./media-thumbnail.js";
import { r2, R2_BUCKET } from "./r2.js";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function brandedCaption(input: {
  eventName: string;
  hashtag: string | null;
  showAttribution: boolean;
}) {
  const lines = [input.eventName.trim() || "Event"];
  if (input.hashtag?.trim()) {
    const tag = input.hashtag.trim().replace(/^#/, "");
    lines.push(`#${tag}`);
  }
  if (input.showAttribution) lines.push("Powered by Snap2Snap");
  return lines;
}

async function readObject(key: string) {
  const object = await r2.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
  if (!object.Body) return null;
  return Buffer.from(await object.Body.transformToByteArray());
}

export async function ensureBrandedPhoto(input: {
  mediaId: string;
  storageKey: string;
  previewKey: string | null;
  brandedKey: string | null;
  fileSize: number;
  eventName: string;
  hashtag: string | null;
  plan: string;
  paymentStatus: string;
  hideAttribution: boolean;
  logoBytes: Buffer | null;
}) {
  if (input.brandedKey) return input.brandedKey;
  const destination = brandedStorageKey(input.storageKey);
  if (destination === input.storageKey) {
    throw new Error("Branded derivative must not replace the original");
  }

  const sourceKey =
    input.previewKey ??
    (input.fileSize <= 8 * 1024 * 1024 ? input.storageKey : previewStorageKey(input.storageKey));
  const source = await readObject(sourceKey);
  if (!source) return null;

  const base = sharp(source).rotate();
  const meta = await base.metadata();
  const width = meta.width ?? 1080;
  const height = meta.height ?? 1080;
  const bandHeight = Math.max(92, Math.round(height * 0.16));
  const lines = brandedCaption({
    eventName: input.eventName,
    hashtag: input.hashtag,
    showAttribution: showSnapAttribution(input),
  });
  const text = lines
    .map((line, index) => {
      const size = index === 0 ? 28 : 16;
      const y = 36 + index * 28;
      return `<text x="24" y="${y}" fill="white" font-size="${size}" font-family="Arial, sans-serif">${escapeXml(line)}</text>`;
    })
    .join("");
  const band = Buffer.from(
    `<svg width="${width}" height="${bandHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="rgba(0,0,0,0.55)"/>${text}</svg>`
  );

  const composites: sharp.OverlayOptions[] = [{ input: band, top: height - bandHeight, left: 0 }];
  if (input.logoBytes) {
    const logo = await sharp(input.logoBytes)
      .resize(72, 72, { fit: "cover" })
      .png()
      .toBuffer();
    composites.push({ input: logo, top: 16, left: width - 88 });
  }

  const output = await sharp(source)
    .rotate()
    .composite(composites)
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  await r2.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: destination,
      Body: output,
      ContentType: "image/jpeg",
    })
  );

  await db.update(media).set({ brandedKey: destination }).where(eq(media.id, input.mediaId));
  return destination;
}
