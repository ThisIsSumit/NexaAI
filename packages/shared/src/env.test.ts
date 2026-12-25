import { describe, expect, it } from "vitest";
import { databaseEnvSchema, parseEnv, redisEnvSchema } from "./env";

describe("parseEnv", () => {
  it("returns valid values", () => {
    const DATABASE_URL = "postgresql://nexa:nexa@localhost:5433/nexa";
    expect(parseEnv(databaseEnvSchema, { DATABASE_URL })).toEqual({ DATABASE_URL });
    const REDIS_URL = "redis://localhost:6379";
    expect(parseEnv(redisEnvSchema, { REDIS_URL })).toEqual({ REDIS_URL });
  });

  it("names a missing variable", () => {
    expect(() => parseEnv(databaseEnvSchema, {})).toThrow("DATABASE_URL");
  });

  it("does not leak the rejected value", () => {
    let message = "";
    try {
      parseEnv(databaseEnvSchema, { DATABASE_URL: "mysql://user:hunter2@host/db" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("hunter2");
  });
});
