import { healthResponseSchema } from "@nexa/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkHealth } from "./health";

const up = () => Promise.resolve();
const down = () => Promise.reject(new Error("secret-host refused"));
const hang = () => new Promise(() => {});

describe("checkHealth", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("is ok when both services answer", async () => {
    const health = await checkHealth({ postgres: up, redis: up });
    expect(healthResponseSchema.parse(health)).toEqual({
      status: "ok",
      services: { postgres: "up", redis: "up" },
    });
  });

  it("reports only the failing service, without error details", async () => {
    const health = await checkHealth({ postgres: down, redis: up });
    expect(health).toEqual({ status: "degraded", services: { postgres: "down", redis: "up" } });
    expect(JSON.stringify(health)).not.toContain("secret-host");
  });

  it("treats a hanging service as down", async () => {
    const health = await checkHealth({ postgres: up, redis: hang }, 20);
    expect(health.services.redis).toBe("down");
  });
});
