import * as Sentry from "@sentry/node";
import { after } from "next/server";

/** Logs an unexpected error, and sends it to Sentry when SENTRY_DSN is set. */
export function reportError(message: string, error: unknown) {
  console.error(message, error);
  Sentry.captureException(error, { tags: { where: message } });
  try {
    // Serverless functions freeze after the response, which would hold the event back.
    after(() => Sentry.flush(2_000));
  } catch {
    // Outside a request. The event is sent in the background.
  }
}
