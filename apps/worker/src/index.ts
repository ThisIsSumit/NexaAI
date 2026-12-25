import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createDb } from "@nexa/db";
import {
  documentChannel,
  INGEST_QUEUE,
  ingestJobSchema,
  MAX_UPLOAD_BYTES,
  s3ClientConfig,
  SYSTEM_QUEUE,
} from "@nexa/shared";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { connection, loadIngestConfig, redisUrl } from "./config";
import { embedTexts } from "./ingest/embed";
import { GENERIC_ERROR, IngestError } from "./ingest/errors";
import { ingestDocument, markFailed, type IngestDeps } from "./ingest/ingest";
import { processSystemJob } from "./processor";

const config = loadIngestConfig();
const { db, pool } = createDb(config.databaseUrl);
const s3 = new S3Client(s3ClientConfig(config.storage));
const publisher = new Redis(redisUrl);
publisher.on("error", (error: Error) => console.error("Redis error:", error.message || error));
if (!config.embedding.LLM_API_KEY)
  console.warn("LLM_API_KEY is not set, so documents will fail at the embedding step.");

const deps: IngestDeps = {
  db,
  async download(storageKey) {
    const object = await s3.send(
      new GetObjectCommand({ Bucket: config.storage.S3_BUCKET, Key: storageKey }),
    );
    if (!object.Body) throw new Error("Storage returned no file");
    if ((object.ContentLength ?? 0) > MAX_UPLOAD_BYTES)
      throw new IngestError("This file is larger than 50 MB.");
    return object.Body.transformToByteArray();
  },
  embed: (texts) =>
    embedTexts(texts, {
      url: config.embedding.EMBEDDING_API_URL,
      apiKey: config.embedding.LLM_API_KEY,
      model: config.embedding.EMBEDDING_MODEL,
    }),
  publish: (documentId, event) =>
    publisher.publish(documentChannel(documentId), JSON.stringify(event)),
};

const systemWorker = new Worker(SYSTEM_QUEUE, (job) => Promise.resolve(processSystemJob(job)), {
  connection,
});
const ingestWorker = new Worker(INGEST_QUEUE, (job) => ingestDocument(job.data, deps), {
  connection,
  concurrency: 2,
  // Parsing a large PDF can hold the CPU for a while. Do not mistake that for a crash.
  lockDuration: 120_000,
});

for (const worker of [systemWorker, ingestWorker]) {
  worker.on("ready", () => console.log(`Worker listening on ${worker.name}`));
  worker.on("completed", (job) => console.log(`Job ${job.id} (${job.name}) completed`));
  worker.on("failed", (job, error) => console.error(`Job ${job?.id} failed:`, error.message));
  worker.on("error", (error) => console.error("Worker error:", error.message || error));
}

// Marked here and not in the job, so Retry only appears once the queue is done with the document.
ingestWorker.on("failed", (job, error) => {
  void (async () => {
    // False while BullMQ still has attempts left.
    if (!job || !(await job.isFailed())) return;
    const { documentId } = ingestJobSchema.parse(job.data);
    const message = error instanceof IngestError ? error.message : GENERIC_ERROR;
    await markFailed(deps, documentId, message);
  })().catch((cause: unknown) => console.error("Could not mark the document as failed:", cause));
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  // Lets active jobs finish before exiting.
  await Promise.all([systemWorker.close(), ingestWorker.close()]);
  await Promise.all([publisher.quit(), pool.end()]);
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
