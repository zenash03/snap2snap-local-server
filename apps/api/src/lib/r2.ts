import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { SIGNED_DOWNLOAD_EXPIRES_IN } from "./download-ticket-policy.js";

export const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

export const R2_BUCKET = process.env.R2_BUCKET_NAME!;

/** Presigned gallery/cover reads. */
export const SIGNED_URL_EXPIRES_IN = 60 * 60 * 24;
/** Presigned PUTs only need to last for the guest upload itself. */
export const SIGNED_UPLOAD_EXPIRES_IN = 15 * 60;
export { SIGNED_DOWNLOAD_EXPIRES_IN };

export async function getSignedReadUrl(key: string | null | undefined) {
  if (!key) return null;

  return getSignedUrl(
    r2,
    new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }),
    { expiresIn: SIGNED_URL_EXPIRES_IN }
  );
}

export async function getSignedUploadUrl(command: PutObjectCommand) {
  return getSignedUrl(r2, command, { expiresIn: SIGNED_UPLOAD_EXPIRES_IN });
}

export async function getSignedDownloadUrl(
  key: string,
  filename: string,
  contentType: string
) {
  const safeName = filename.replace(/[\r\n"]/g, "_");
  return getSignedUrl(
    r2,
    new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
      ResponseContentType: contentType,
    }),
    { expiresIn: SIGNED_DOWNLOAD_EXPIRES_IN }
  );
}