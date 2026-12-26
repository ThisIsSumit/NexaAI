import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createDb } from "@nexa/db";
import { MAX_UPLOAD_BYTES, s3ClientConfig } from "@nexa/shared";
import { loadIngestConfig } from "./config";
import { embedDocuments } from "./ingest/embed";
import { IngestError } from "./ingest/errors";
import { RateLimiter } from "./ingest/rate-limit";
import { log } from "./log";

/** The real database, storage and embedding service. The worker and the demo seed share them. */
export function connectServices() {
  const { databaseUrl, storage, embedding } = loadIngestConfig();
  if (!embedding.EMBEDDING_API_KEY)
    log.warn("EMBEDDING_API_KEY is not set, so documents will fail at the embedding step");
  const { db, pool } = createDb(databaseUrl);
  const s3 = new S3Client(s3ClientConfig(storage));
  const limiter = new RateLimiter(
    embedding.EMBEDDING_REQUESTS_PER_MINUTE,
    embedding.EMBEDDING_TOKENS_PER_MINUTE,
  );
  return {
    db,
    pool,
    s3,
    bucket: storage.S3_BUCKET,
    download: async (storageKey: string) => {
      const object = await s3.send(
        new GetObjectCommand({ Bucket: storage.S3_BUCKET, Key: storageKey }),
      );
      if (!object.Body) throw new Error("Storage returned no file");
      if ((object.ContentLength ?? 0) > MAX_UPLOAD_BYTES)
        throw new IngestError("This file is larger than 50 MB.");
      return object.Body.transformToByteArray();
    },
    embed: (texts: string[]) =>
      embedDocuments(texts, {
        url: embedding.EMBEDDING_API_URL,
        apiKey: embedding.EMBEDDING_API_KEY,
        model: embedding.EMBEDDING_MODEL,
        limiter,
      }),
  };
}
