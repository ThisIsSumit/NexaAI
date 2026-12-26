import { scrubEvent } from "@nexa/shared";
import { captureException, init } from "@sentry/browser";

init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  initialScope: { tags: { app: "browser" } },
  beforeSend: scrubEvent,
});

export { captureException };
