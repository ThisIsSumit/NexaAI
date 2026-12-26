import { scrubEvent } from "@nexa/shared";
import * as Sentry from "@sentry/node";
import { sentryDsn } from "./config";
import { log } from "./log";

// Without a DSN every call below does nothing.
Sentry.init({
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NODE_ENV ?? "development",
  release: process.env.RAILWAY_GIT_COMMIT_SHA ?? process.env.RENDER_GIT_COMMIT,
  initialScope: { tags: { app: "worker" } },
  beforeSend: scrubEvent,
});

/** Logs an error that needs attention, and sends it to Sentry. */
export function reportError(error: unknown, fields: Record<string, unknown>, message: string) {
  log.error({ ...fields, err: error }, message);
  Sentry.captureException(error, { tags: { where: message }, extra: fields });
}

export const flushErrors = () => Sentry.flush(2_000);
