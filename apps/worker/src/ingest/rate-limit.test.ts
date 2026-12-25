import { expect, it } from "vitest";
import { RateLimiter } from "./rate-limit";

const WINDOW = 200;

async function timings(limiter: RateLimiter, sizes: number[]) {
  const start = performance.now();
  return Promise.all(
    sizes.map(async (size) => {
      await limiter.acquire(size);
      return Math.floor((performance.now() - start + 5) / WINDOW);
    }),
  );
}

it("spreads requests over windows when there are too many", async () => {
  expect(await timings(new RateLimiter(3, 1_000, WINDOW), [1, 1, 1, 1, 1])).toEqual([
    0, 0, 0, 1, 1,
  ]);
});

it("spreads requests over windows when they are too large together", async () => {
  expect(await timings(new RateLimiter(10, 100, WINDOW), [60, 40, 50])).toEqual([0, 0, 1]);
});

it("does not hang on a request larger than the limit", async () => {
  expect(await timings(new RateLimiter(10, 100, WINDOW), [500, 10])).toEqual([0, 1]);
});
