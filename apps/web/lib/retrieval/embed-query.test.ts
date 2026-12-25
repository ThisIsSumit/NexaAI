import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CACHE_SECONDS, cacheKey, embedQuery, type VectorCache } from "./embed-query";

const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0.25);
const service = { url: "https://ai.test/v1", apiKey: "key", model: "m" };
const store = new Map<string, string>();
const cache = {
  get: vi.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
  set: vi.fn<VectorCache["set"]>((key, value) => Promise.resolve(store.set(key, value))),
};
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json({ data: [{ index: 0, embedding: vector }] })),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("embeds a question once, then reads it from the cache for 24 hours", async () => {
  expect(await embedQuery("How much?", { cache, service })).toEqual(vector);
  expect(await embedQuery("  How much? ", { cache, service })).toEqual(vector);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).toMatchObject({
    model: "m",
    input: ["How much?"],
    input_type: "query",
  });
  const key = cacheKey("m", "How much?");
  expect(cache.set).toHaveBeenCalledWith(key, JSON.stringify(vector), "EX", CACHE_SECONDS);
  expect(key).not.toContain("How much");
});

it("uses a different key for another question or model", () => {
  expect(new Set([cacheKey("m", "a"), cacheKey("m", "b"), cacheKey("n", "a")]).size).toBe(3);
});

it("works without the cache, and ignores damaged entries", async () => {
  cache.get.mockRejectedValueOnce(new Error("Redis is down"));
  cache.set.mockRejectedValueOnce(new Error("Redis is down"));
  expect(await embedQuery("a", { cache, service })).toEqual(vector);
  store.set(cacheKey("m", "b"), "[1,2]");
  expect(await embedQuery("b", { cache, service })).toEqual(vector);
});

it("explains failures and does not cache them", async () => {
  fetchMock.mockResolvedValueOnce(new Response("slow down", { status: 429 }));
  await expect(embedQuery("a", { cache, service })).rejects.toThrow("wait a minute");
  fetchMock.mockResolvedValueOnce(new Response("bad key", { status: 401 }));
  await expect(embedQuery("a", { cache, service })).rejects.toThrow("refused the key");
  await expect(embedQuery("a", { cache, service: { ...service, apiKey: "" } })).rejects.toThrow(
    "missing",
  );
  expect(cache.set).not.toHaveBeenCalled();
});
