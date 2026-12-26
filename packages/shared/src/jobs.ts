import { z } from "zod";

export const SYSTEM_QUEUE = "nexa-system";
export const PING_JOB = "ping";

/** Proves the queue and worker are connected. */
export const pingJobSchema = z.object({ sentAt: z.iso.datetime() });
export type PingJob = z.infer<typeof pingJobSchema>;

export const INGEST_QUEUE = "nexa-ingest";
export const INGEST_JOB = "ingest";

export const ingestJobSchema = z.object({ documentId: z.uuid() });
export type IngestJob = z.infer<typeof ingestJobSchema>;

/** Crashes and outages are retried this many times. Problems with the file itself are not. */
export const ingestJobOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 2_000 },
  removeOnComplete: true,
  /** The failed-jobs page lists these. */
  removeOnFail: { age: 30 * 24 * 60 * 60 },
};
