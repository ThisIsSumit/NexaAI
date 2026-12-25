import { UnrecoverableError } from "bullmq";

/** A problem retrying will not fix. The message is shown to the user, so write it for them. */
export class IngestError extends UnrecoverableError {
  constructor(message: string) {
    super(message);
    this.name = "IngestError";
  }
}

export const GENERIC_ERROR = "Something went wrong while processing this file. Please try again.";
