import { adminEnvSchema, parseEnv } from "@nexa/shared";
import { getIngestQueue } from "@/lib/queue";

const MAX_LISTED = 100;
/** Without Redis, BullMQ would wait for it forever. */
const TIMEOUT_MS = 5_000;

async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Redis did not answer in time")), TIMEOUT_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export interface FailedJob {
  id: string;
  reason: string;
  attempts: number;
  failedAt: Date | null;
}

/** Anyone can sign up with any address, so being in ADMIN_EMAILS counts only once confirmed. */
export const isAdmin = (user: { email?: string | null; verified?: boolean } | null | undefined) =>
  Boolean(user?.verified && user.email) &&
  parseEnv(adminEnvSchema, process.env).ADMIN_EMAILS.includes(user!.email!.toLowerCase());

/** The newest failures from every workspace. Holds ids and reasons, never file names or text. */
export async function listFailedJobs(): Promise<{ total: number; jobs: FailedJob[] }> {
  const queue = getIngestQueue();
  const [total, jobs] = await inTime(
    Promise.all([queue.getFailedCount(), queue.getFailed(0, MAX_LISTED - 1)]),
  );
  return {
    total,
    jobs: jobs.map((job) => ({
      id: job.id!,
      reason: job.failedReason,
      attempts: job.attemptsMade,
      failedAt: job.finishedOn ? new Date(job.finishedOn) : null,
    })),
  };
}

/** Puts a failed job back in the queue with fresh attempts. False when it is no longer failed. */
export async function retryFailedJob(id: string) {
  const job = await inTime(getIngestQueue().getJob(id));
  if (!job || !(await job.isFailed())) return false;
  await job.retry("failed", { resetAttemptsMade: true });
  return true;
}
