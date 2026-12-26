import { INGEST_JOB, INGEST_QUEUE, ingestJobOptions, type IngestJob } from "@nexa/shared";
import { Queue } from "bullmq";
import { getRedis } from "@/lib/services";

let shared: Queue<IngestJob> | undefined;

export const getIngestQueue = () =>
  (shared ??= new Queue<IngestJob>(INGEST_QUEUE, { connection: getRedis() }));

/** The document id is the job id, so a document is never queued twice at once. */
export async function enqueueIngest(documentId: string) {
  const queue = getIngestQueue();
  // A failed job keeps its id, which would make BullMQ ignore the new one.
  const previous = await queue.getJob(documentId);
  if (previous && (await previous.isFailed())) await previous.remove();
  await queue.add(INGEST_JOB, { documentId }, { ...ingestJobOptions, jobId: documentId });
}
