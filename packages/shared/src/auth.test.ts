import { describe, expect, it } from "vitest";
import { authEnvSchema, callbackUrlSchema } from "./auth";
import { parseEnv } from "./env";

describe("callbackUrlSchema", () => {
  it("keeps app paths", () => {
    expect(callbackUrlSchema.parse("/app/docs?id=1")).toBe("/app/docs?id=1");
  });

  it.each(["https://evil.test", "//evil.test", "/application", "/app\\evil", undefined])(
    "replaces %s with /app",
    (value) => expect(callbackUrlSchema.parse(value)).toBe("/app"),
  );
});

describe("authEnvSchema", () => {
  const env = {
    AUTH_SECRET: "x".repeat(32),
    AUTH_URL: "http://localhost:3000",
    EMAIL_SERVER: "smtp://localhost:1025",
    EMAIL_FROM: "Nexa <login@nexa.local>",
  };

  it("treats blank Google credentials as not configured", () => {
    const parsed = parseEnv(authEnvSchema, { ...env, AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "" });
    expect(parsed.AUTH_GOOGLE_ID).toBeUndefined();
  });

  it("rejects half-configured Google credentials", () => {
    expect(() => parseEnv(authEnvSchema, { ...env, AUTH_GOOGLE_ID: "id" })).toThrow(
      "AUTH_GOOGLE_SECRET",
    );
  });
});
