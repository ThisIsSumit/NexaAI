/** Database errors list the values of the query, which can be a user's question or document. */
export const withoutQueryValues = (message: string) => message.replace(/\nparams: [\s\S]*$/, "");

/** The parts of a Sentry event that can hold what users wrote. The three SDKs share this shape. */
interface ErrorEvent {
  request?: object;
  user?: object;
  breadcrumbs?: object[];
  exception?: { values?: { value?: string }[] };
}

/** Run on every event before it leaves for Sentry. Keeps the error, and drops the user's data. */
export function scrubEvent<T extends ErrorEvent>(event: T): T {
  if (event.request) {
    const request = event.request as Record<string, unknown>;
    for (const key of ["data", "cookies", "headers", "query_string", "env"]) delete request[key];
    if (typeof request.url === "string") request.url = request.url.replace(/\?.*$/, "");
  }
  delete event.user;
  delete event.breadcrumbs;
  for (const error of event.exception?.values ?? [])
    if (error.value) error.value = withoutQueryValues(error.value);
  return event;
}
