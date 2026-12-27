import { afterEach, expect, it, vi } from "vitest";
import { isAdmin, listFailedJobs, retryFailedJob } from "./failed-jobs";

const queue = vi.hoisted(() => ({ getFailedCount: vi.fn(), getFailed: vi.fn(), getJob: vi.fn() }));
vi.mock("@/lib/queue", () => ({ getIngestQueue: () => queue }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("lets in only the people in ADMIN_EMAILS", () => {
  const check = (email: string | null) => isAdmin({ email, verified: true });
  vi.stubEnv("ADMIN_EMAILS", "");
  expect([check("a@nexa.test"), check(""), check(null), isAdmin(null)]).not.toContain(true);
  vi.stubEnv("ADMIN_EMAILS", "A@nexa.test, b@nexa.test");
  expect(["a@nexa.test", "B@nexa.test", "c@nexa.test"].map(check)).toEqual([true, true, false]);
});

it("keeps out someone who only signed up with an admin's address", () => {
  vi.stubEnv("ADMIN_EMAILS", "a@nexa.test");
  expect(isAdmin({ email: "a@nexa.test", verified: false })).toBe(false);
  expect(isAdmin({ email: "a@nexa.test" })).toBe(false);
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
