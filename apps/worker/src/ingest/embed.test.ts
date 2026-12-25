import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { embedDocuments, makeBatches } from "./embed";
import { IngestError, ServiceError } from "./errors";
import { RateLimiter } from "./rate-limit";

const config = {
  url: "https://ai.test/v1",
  apiKey: "key",
  model: "m",
  limiter: new RateLimiter(1_000, 1_000_000),
  baseDelayMs: 1,
  rateLimitDelayMs: 1,
};
const fetchMock = vi.fn<typeof fetch>();

/** Answers out of order, marking each vector with the number in its text. */
const answer: typeof fetch = (_url, init) => {
  const { input } = JSON.parse(init!.body as string) as { input: string[] };
  const data = input.map((text, index) => ({
    index,
    embedding: new Array<number>(EMBEDDING_DIMENSIONS).fill(Number(text)),
  }));
  return Promise.resolve(Response.json({ data: data.reverse() }));
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock.mockReset().mockImplementation(answer));
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("makeBatches", () => {
  it("allows 64 passages, or fewer when they are long", () => {
    const sizes = (texts: string[], limit: number) =>
      makeBatches(texts, limit).map((batch) => batch.input.length);
    expect(sizes(new Array<string>(130).fill("a"), 10_000)).toEqual([64, 64, 2]);
    const long = "word ".repeat(499) + "word";
    const batches = makeBatches(new Array<string>(40).fill(long), 10_000);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.every((batch) => batch.tokens <= 10_000)).toBe(true);
  });
});

describe("embedDocuments", () => {
  it("keeps the order across batches and marks passages as documents", async () => {
    const texts = Array.from({ length: 130 }, (_, i) => String(i));
    const vectors = await embedDocuments(texts, config);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(vectors.map((vector) => vector[0])).toEqual(vectors.map((_, i) => i));
    const body = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string) as object;
    expect(body).toMatchObject({ input_type: "document", output_dimension: EMBEDDING_DIMENSIONS });
  });

  it("retries rate limits, server errors and dropped connections", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("slow down", { status: 429 }))
      .mockResolvedValueOnce(new Response("oops", { status: 503 }))
      .mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await embedDocuments(["7"], config)).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("gives up after five attempts", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response("oops", { status: 500 })));
    await expect(embedDocuments(["1"], config)).rejects.toThrow(ServiceError);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("does not retry a bad key, an empty balance or a missing key", async () => {
    fetchMock.mockResolvedValueOnce(new Response("bad key", { status: 401 }));
    await expect(embedDocuments(["1"], config)).rejects.toThrow("refused the key");
    fetchMock.mockResolvedValueOnce(new Response("pay", { status: 402 }));
    await expect(embedDocuments(["1"], config)).rejects.toThrow(IngestError);
    await expect(embedDocuments(["1"], { ...config, apiKey: "" })).rejects.toThrow("missing");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
