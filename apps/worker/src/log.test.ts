import { expect, it } from "vitest";
import { describeError } from "./log";

it("describes an error without the values of the query that failed", () => {
  const cause = new Error("value too long");
  const error = new Error('Failed query: insert into "chunks"\nparams: the text\nof a lease', {
    cause,
  });
  const described = describeError(error);
  expect(described).toMatchObject({
    message: 'Failed query: insert into "chunks"',
    cause: "value too long",
  });
  expect(JSON.stringify(described)).not.toContain("lease");
  expect(described.stack).toContain("log.test.ts");
});
