/**
 * Creates the storage bucket if it does not exist and allows browsers to
 * upload to it directly. Used by the Docker setup against the local SeaweedFS
 * store; harmless against a real R2 bucket that already exists.
 *
 *   pnpm --filter @app/api storage:ensure-bucket
 */
import { loadApiEnv } from "../lib/load-api-env.js";

loadApiEnv();

const { CreateBucketCommand, HeadBucketCommand, PutBucketCorsCommand } = await import("@aws-sdk/client-s3");
const { r2, R2_BUCKET } = await import("../lib/r2.js");

async function main() {
  if (!R2_BUCKET) throw new Error("R2_BUCKET_NAME is not set");

  let exists = false;
  for (let attempt = 1; attempt <= 30; attempt++) {
    try {
      await r2.send(new HeadBucketCommand({ Bucket: R2_BUCKET }));
      exists = true;
      break;
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404 || status === 403) break;
      // The store is still starting.
      if (attempt === 30) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  if (!exists) {
    await r2.send(new CreateBucketCommand({ Bucket: R2_BUCKET }));
    console.log(`Created bucket "${R2_BUCKET}".`);
  } else {
    console.log(`Bucket "${R2_BUCKET}" is ready.`);
  }

  try {
    await r2.send(
      new PutBucketCorsCommand({
        Bucket: R2_BUCKET,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: (process.env.CORS_ORIGIN ?? "*").split(",").map((o) => o.trim()).filter(Boolean),
              AllowedMethods: ["GET", "PUT", "HEAD"],
              AllowedHeaders: ["*"],
              ExposeHeaders: ["ETag"],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      })
    );
  } catch (error) {
    console.warn("Could not set bucket CORS (the store may allow all origins already):", error instanceof Error ? error.message : error);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
