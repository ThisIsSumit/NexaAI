import { SYSTEM_QUEUE } from "@nexa/shared";
import { Worker } from "bullmq";
import { connection } from "./config";
import { processSystemJob } from "./processor";

const worker = new Worker(SYSTEM_QUEUE, (job) => Promise.resolve(processSystemJob(job)), {
  connection,
});

worker.on("ready", () => console.log(`Worker listening on ${SYSTEM_QUEUE}`));
worker.on("completed", (job) => console.log(`Job ${job.id} (${job.name}) completed`));
worker.on("failed", (job, error) => console.error(`Job ${job?.id} failed:`, error.message));
worker.on("error", (error) => console.error("Worker error:", error.message || error));

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  // Lets the active job finish before exiting.
  await worker.close();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
