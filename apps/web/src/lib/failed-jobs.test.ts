import { afterEach, expect, it, vi } from "vitest";
import { isAdmin, listFailedJobs, retryFailedJob } from "./failed-jobs";

const queue = vi.hoisted(() => ({ getFailedCount: vi.fn(), getFailed: vi.fn(), getJob: vi.fn() }));
vi.mock("@/lib/queue", () => ({ getIngestQueue: () => queue }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("lets in only the people in ADMIN_EMAILS", () => {
  vi.stubEnv("ADMIN_EMAILS", "");
  expect([isAdmin("a@nexa.test"), isAdmin(""), isAdmin(null)]).toEqual([false, false, false]);
  vi.stubEnv("ADMIN_EMAILS", "A@nexa.test, b@nexa.test");
  expect([isAdmin("a@nexa.test"), isAdmin("B@nexa.test"), isAdmin("c@nexa.test")]).toEqual([
    true,
    true,
    false,
  ]);
});

it("lists what an operator needs", async () => {
  const finishedOn = Date.UTC(2026, 0, 2);
  queue.getFailedCount.mockResolvedValue(1);
  queue.getFailed.mockResolvedValue([
    { id: "1", failedReason: "Down", attemptsMade: 3, finishedOn, data: { documentId: "1" } },
  ]);
  expect(await listFailedJobs()).toEqual({
    total: 1,
    jobs: [{ id: "1", reason: "Down", attempts: 3, failedAt: new Date(finishedOn) }],
  });
});

it("gives up when Redis does not answer", async () => {
  vi.useFakeTimers();
  queue.getFailedCount.mockReturnValue(new Promise(() => {}));
  const result = expect(listFailedJobs()).rejects.toThrow("in time");
  await vi.advanceTimersByTimeAsync(5_000);
  await result;
});

it("retries only jobs that are still failed", async () => {
  const retry = vi.fn();
  queue.getJob.mockResolvedValueOnce({ isFailed: () => Promise.resolve(true), retry });
  expect(await retryFailedJob("1")).toBe(true);
  expect(retry).toHaveBeenCalledWith("failed", { resetAttemptsMade: true });
  queue.getJob.mockResolvedValueOnce({ isFailed: () => Promise.resolve(false), retry });
  expect(await retryFailedJob("1")).toBe(false);
  queue.getJob.mockResolvedValueOnce(undefined);
  expect(await retryFailedJob("1")).toBe(false);
  expect(retry).toHaveBeenCalledOnce();
});
