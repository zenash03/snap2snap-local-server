import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { SIGNED_DOWNLOAD_EXPIRES_IN } from "./download-ticket-policy.js";

const credentials = {
  accessKeyId: process.env.R2_ACCESS_KEY_ID!,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
};

/**
 * Cloudflare R2 by default. Set R2_ENDPOINT to use another S3-compatible store
 * (the Docker setup uses SeaweedFS). R2_PUBLIC_ENDPOINT is the address browsers
 * reach the same store at, when it differs from the one the API uses
 * (e.g. http://localhost:8333 outside Docker vs http://storage:8333 inside).
 */
const customEndpoint = process.env.R2_ENDPOINT?.trim() || undefined;
const endpoint = customEndpoint ?? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
const publicEndpoint = process.env.R2_PUBLIC_ENDPOINT?.trim() || endpoint;

function storageClient(url: string) {
  return new S3Client({
    region: process.env.R2_REGION?.trim() || (customEndpoint ? "us-east-1" : "auto"),
    endpoint: url,
    // Self-hosted stores address buckets by path, not by subdomain.
    forcePathStyle: Boolean(customEndpoint),
    // The SDK otherwise puts a checksum of the (still empty) body into presigned
    // upload URLs. R2 ignores it; S3-compatible stores such as SeaweedFS reject
    // the browser's upload because the real file does not match.
    ...(customEndpoint
      ? { requestChecksumCalculation: "WHEN_REQUIRED" as const, responseChecksumValidation: "WHEN_REQUIRED" as const }
      : {}),
    credentials,
  });
}

/** Server-side reads and writes. */
export const r2 = storageClient(endpoint);

/** Signs URLs handed to browsers (gallery reads, guest uploads, downloads). */
export const r2Signer = publicEndpoint === endpoint ? r2 : storageClient(publicEndpoint);

export const R2_BUCKET = process.env.R2_BUCKET_NAME!;

/** Presigned gallery/cover reads. */
export const SIGNED_URL_EXPIRES_IN = 60 * 60 * 24;
/** Presigned PUTs only need to last for the guest upload itself. */
export const SIGNED_UPLOAD_EXPIRES_IN = 15 * 60;
export { SIGNED_DOWNLOAD_EXPIRES_IN };

export async function getSignedReadUrl(key: string | null | undefined) {
  if (!key) return null;

  return getSignedUrl(
    r2Signer,
    new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }),
    { expiresIn: SIGNED_URL_EXPIRES_IN }
  );
}

export async function getSignedUploadUrl(command: PutObjectCommand) {
  return getSignedUrl(r2Signer, command, { expiresIn: SIGNED_UPLOAD_EXPIRES_IN });
}

export async function getSignedDownloadUrl(
  key: string,
  filename: string,
  contentType: string
) {
  const safeName = filename.replace(/[\r\n"]/g, "_");
  return getSignedUrl(
    r2Signer,
    new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
      ResponseContentType: contentType,
    }),
    { expiresIn: SIGNED_DOWNLOAD_EXPIRES_IN }
  );
}