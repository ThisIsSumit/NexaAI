import { z } from "zod";

export const SYSTEM_QUEUE = "nexa-system";
export const PING_JOB = "ping";

/** Proves the queue and worker are connected. Document jobs arrive in a later phase. */
export const pingJobSchema = z.object({ sentAt: z.iso.datetime() });
export type PingJob = z.infer<typeof pingJobSchema>;
