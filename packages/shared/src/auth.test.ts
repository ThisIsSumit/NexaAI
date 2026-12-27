import { describe, expect, it } from "vitest";
import { authEnvSchema, callbackUrlSchema, signUpSchema } from "./auth";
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

describe("signUpSchema", () => {
  const password = "long enough";

  it("treats the same address in other capitals as one account", () => {
    expect(signUpSchema.parse({ email: " Me@Nexa.Test ", password }).email).toBe("me@nexa.test");
  });

  it.each([
    { email: "nope", password },
    { email: "public-demo@nexa.invalid", password },
    { email: "me@nexa.test", password: "short" },
    { email: "me@nexa.test", password: "x".repeat(201) },
  ])("refuses $email with a password of $password.length characters", (input) =>
    expect(signUpSchema.safeParse(input).success).toBe(false),
  );
});

describe("authEnvSchema", () => {
  const env = {
    AUTH_SECRET: "x".repeat(32),
    AUTH_URL: "http://localhost:3000",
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
