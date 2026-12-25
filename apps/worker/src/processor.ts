import { PING_JOB, pingJobSchema } from "@nexa/shared";

export interface JobInput {
  name: string;
  data: unknown;
}

export function processSystemJob(job: JobInput): { receivedAt: string } {
  if (job.name !== PING_JOB) throw new Error(`Unknown job: ${job.name}`);
  pingJobSchema.parse(job.data);
  return { receivedAt: new Date().toISOString() };
}
