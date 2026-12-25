import { PING_JOB, SYSTEM_QUEUE, type PingJob } from "@nexa/shared";
import { Queue, QueueEvents } from "bullmq";
import { connection } from "./config";

/** Sends one job and waits for a running worker to complete it. */
const queue = new Queue(SYSTEM_QUEUE, { connection });
const events = new QueueEvents(SYSTEM_QUEUE, { connection });
try {
  await events.waitUntilReady();
  const data: PingJob = { sentAt: new Date().toISOString() };
  const job = await queue.add(PING_JOB, data, { removeOnComplete: 100, removeOnFail: 100 });
  console.log("Worker replied:", await job.waitUntilFinished(events, 10_000));
} finally {
  await events.close();
  await queue.close();
}
