import { withoutQueryValues } from "@nexa/shared";
import type { Job } from "bullmq";
import pino from "pino";

/** One JSON object per line. Holds ids, counts and times, never file names or their text. */
export const log = pino({
  level: process.env.LOG_LEVEL || (process.env.VITEST ? "silent" : "info"),
  base: { app: "worker" },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: (level) => ({ level }) },
  serializers: { err: describeError },
});

/** pino's own serializer copies every property, and database errors carry the values they saved. */
export function describeError(error: unknown) {
  if (!(error instanceof Error)) return { message: String(error) };
  const message = withoutQueryValues(error.message);
  return {
    type: error.name,
    message,
    stack: error.stack?.replace(error.message, () => message),
    cause: causeOf(error),
  };
}

export function causeOf({ cause }: Error): string | undefined {
  if (cause === undefined) return undefined;
  return withoutQueryValues(
    cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "unknown",
  );
}

export const jobFields = (job: Pick<Job, "id" | "name" | "attemptsMade">) => ({
  jobId: job.id,
  job: job.name,
  attempt: job.attemptsMade,
});

export const durationOf = ({ processedOn, finishedOn }: Pick<Job, "processedOn" | "finishedOn">) =>
  processedOn === undefined ? undefined : (finishedOn ?? Date.now()) - processedOn;
