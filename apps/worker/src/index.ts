import { documentChannel, INGEST_QUEUE, ingestJobSchema, SYSTEM_QUEUE } from "@nexa/shared";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { connection, redisUrl } from "./config";
import { flushErrors, reportError } from "./errors";
import { IngestError, messageFor } from "./ingest/errors";
import { ingestDocument, markFailed, type IngestDeps } from "./ingest/ingest";
import { causeOf, durationOf, jobFields, log } from "./log";
import { processSystemJob } from "./processor";
import { connectServices } from "./services";

const { db, pool, download, embed } = connectServices();
const publisher = new Redis(redisUrl);
publisher.on("error", (error: Error) => log.error({ err: error }, "redis error"));

const deps: IngestDeps = {
  db,
  download,
  embed,
  publish(documentId, event) {
    log.info({ documentId, status: event.status, pageCount: event.pageCount }, "document status");
    return publisher.publish(documentChannel(documentId), JSON.stringify(event));
  },
};

/** An idle worker asks Redis for work once a minute. New jobs still wake it at once. */
const drainDelay = 60;

const systemWorker = new Worker(SYSTEM_QUEUE, (job) => Promise.resolve(processSystemJob(job)), {
  connection,
  drainDelay,
});
const ingestWorker = new Worker(INGEST_QUEUE, (job) => ingestDocument(job.data, deps), {
  connection,
  drainDelay,
  concurrency: 2,
  // Parsing a large PDF can hold the CPU for a while. Do not mistake that for a crash.
  lockDuration: 120_000,
});

for (const worker of [systemWorker, ingestWorker]) {
  const queue = worker.name;
  worker.on("ready", () => log.info({ queue }, "worker listening"));
  worker.on("active", (job) =>
    log.info({ queue, ...jobFields(job), waitedMs: Date.now() - job.timestamp }, "job started"),
  );
  worker.on("completed", (job, result: unknown) =>
    log.info({ queue, ...jobFields(job), durationMs: durationOf(job), result }, "job completed"),
  );
  worker.on("error", (error) => log.error({ queue, err: error }, "worker error"));
}

systemWorker.on("failed", (job, error) =>
  reportError(error, { queue: SYSTEM_QUEUE, ...(job && jobFields(job)) }, "job failed"),
);

ingestWorker.on("failed", (job, error) => {
  void (async () => {
    if (!job) return reportError(error, { queue: INGEST_QUEUE }, "job lost");
    // False while BullMQ still has attempts left.
    const final = await job.isFailed();
    const fields = { queue: INGEST_QUEUE, ...jobFields(job), durationMs: durationOf(job), final };
    // A file that cannot be read is the user's to fix. Anything else is ours.
    if (error instanceof IngestError || !final)
      log.warn({ ...fields, reason: error.message, cause: causeOf(error) }, "job failed");
    else reportError(error, fields, "job failed");
    // Marked here and not in the job, so Retry only appears once the queue is done with it.
    if (final)
      await markFailed(deps, ingestJobSchema.parse(job.data).documentId, messageFor(error));
  })().catch((cause: unknown) => reportError(cause, {}, "could not mark the document as failed"));
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  // Lets active jobs finish before exiting.
  await Promise.all([systemWorker.close(), ingestWorker.close()]);
  await Promise.all([publisher.quit(), pool.end(), flushErrors()]);
  log.info("worker stopped");
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
