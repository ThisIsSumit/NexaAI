import { PING_JOB } from "@nexa/shared";
import { describe, expect, it } from "vitest";
import { processSystemJob } from "./processor";

describe("processSystemJob", () => {
  it("answers a ping", () => {
    const result = processSystemJob({ name: PING_JOB, data: { sentAt: new Date().toISOString() } });
    expect(Date.parse(result.receivedAt)).not.toBeNaN();
  });

  it("rejects bad data and unknown jobs", () => {
    expect(() => processSystemJob({ name: PING_JOB, data: { sentAt: "soon" } })).toThrow();
    expect(() => processSystemJob({ name: "nope", data: {} })).toThrow("Unknown job: nope");
  });
});
