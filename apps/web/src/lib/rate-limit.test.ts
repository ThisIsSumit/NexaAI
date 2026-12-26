import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { visitorId } from "./demo";
import { enforceLimit, limits, overLimit } from "./rate-limit";

const store = (count: number, error: Error | null = null) => {
  const calls = { set: vi.fn(), incr: vi.fn(), ttl: vi.fn() };
  const exec = () =>
    Promise.resolve<[Error | null, unknown][]>([
      [error, "OK"],
      [null, count],
      [null, 90],
    ]);
  return { calls, multi: () => ({ ...calls, exec }) };
};

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe("overLimit", () => {
  it.each(Object.values(limits))(
    "$name: allows $max, then says how long to wait",
    async (limit) => {
      const redis = store(limit.max);
      expect(await overLimit(redis, limit, "u")).toBeNull();
      expect(redis.calls.set).toHaveBeenCalledWith(
        `nexa:${limit.name}:u`,
        0,
        "EX",
        limit.seconds,
        "NX",
      );
      expect(await overLimit(store(limit.max + 1), limit, "u")).toBe(90);
    },
  );

  it("lets users through when Redis fails, but not visitors of the demo", async () => {
    const down = () => store(1, new Error("down"));
    expect(await overLimit(down(), limits.questions, "u")).toBeNull();
    for (const limit of [limits.demoQuestions, limits.demoTotal])
      await expect(overLimit(down(), limit, "u")).rejects.toMatchObject({ status: 503 });
  });
});

it("answers 429 with the time left", async () => {
  await expect(enforceLimit(store(31), limits.questions, "u")).rejects.toMatchObject({
    status: 429,
    message:
      "You've asked 30 questions in 10 minutes, which is the limit. You can try again in 2 minutes.",
  });
});

it("tells demo visitors apart without revealing their address", () => {
  const visitor = (address: string) => visitorId(new Headers({ "x-forwarded-for": address }));
  expect(visitor("1.2.3.4, 10.0.0.1")).toBe(visitor("1.2.3.4"));
  expect(visitor("1.2.3.4")).not.toBe(visitor("1.2.3.5"));
  expect(visitor("1.2.3.4")).not.toContain("1.2.3.4");
});
