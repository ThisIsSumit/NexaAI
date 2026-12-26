"use client";

import { useEffect } from "react";

/** Loaded after the page, and only in the workspace, so it never slows the landing page. */
const load = () =>
  process.env.NEXT_PUBLIC_SENTRY_DSN ? import("@/lib/browser-errors") : Promise.resolve(null);

/** Sends errors in the browser to Sentry when NEXT_PUBLIC_SENTRY_DSN is set. */
export function ErrorReporting({ error }: { error?: Error }) {
  useEffect(() => {
    void load()
      .then((sentry) => error && sentry?.captureException(error))
      .catch(() => {});
  }, [error]);
  return null;
}
