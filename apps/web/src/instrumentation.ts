import type { Instrumentation } from "next";

// Next also compiles this file for the Edge runtime, where @sentry/node cannot be built. It leaves
// out imports inside `if (NEXT_RUNTIME === "nodejs")`, but in dev not those after an early return.

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.SENTRY_DSN) return;
    const [Sentry, { scrubEvent }] = await Promise.all([
      import("@sentry/node"),
      import("@nexa/shared"),
    ]);
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
      release: process.env.VERCEL_GIT_COMMIT_SHA,
      initialScope: { tags: { app: "web" } },
      beforeSend: scrubEvent,
    });
  }
}

/** Errors that no route handled, such as a page that failed to render. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { reportError } = await import("./lib/report");
    reportError(`${context.routeType} ${context.routePath}`, error);
  }
};
