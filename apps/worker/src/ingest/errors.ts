import { UnrecoverableError } from "bullmq";

/** A problem retrying will not fix. The message is shown to the user, so write it for them. */
export class IngestError extends UnrecoverableError {
  constructor(message: string) {
    super(message);
    this.name = "IngestError";
  }
}

/** An outage, so the job is retried. The message is shown to the user if every attempt fails. */
export class ServiceError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ServiceError";
  }
}

/** Hides the details of unexpected errors, which are in the worker's log. */
export const messageFor = (error: Error) =>
  error instanceof IngestError || error instanceof ServiceError
    ? error.message
    : "Something went wrong while processing this file. Please try again.";
