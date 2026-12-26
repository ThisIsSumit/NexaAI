import { expect, it } from "vitest";
import { scrubEvent } from "./redact";

it("keeps the error, and removes everything a user wrote", () => {
  const event = scrubEvent({
    level: "error",
    user: { ip_address: "1.2.3.4" },
    breadcrumbs: [{ message: "secret" }],
    request: {
      url: "https://nexa.test/api/debug/search?q=secret",
      method: "POST",
      data: '{"question":"secret"}',
      cookies: { session: "secret" },
      headers: { cookie: "secret" },
      query_string: "q=secret",
    },
    exception: {
      values: [
        { type: "Error", value: 'Failed query: insert into "messages"\nparams: a,\nsecret' },
      ],
    },
  });
  expect(JSON.stringify(event)).not.toMatch(/secret|1\.2\.3\.4/);
  expect(event).toMatchObject({
    level: "error",
    request: { url: "https://nexa.test/api/debug/search", method: "POST" },
    exception: { values: [{ value: 'Failed query: insert into "messages"' }] },
  });
});
