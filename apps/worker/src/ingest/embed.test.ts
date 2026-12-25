import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { embedTexts } from "./embed";
import { IngestError } from "./errors";

const config = { url: "https://ai.test/v1", apiKey: "key", model: "m", baseDelayMs: 1 };
const fetchMock = vi.fn<typeof fetch>();

/** Answers out of order, marking each vector with the number at the end of its text. */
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

describe("embedTexts", () => {
  it("sends batches of 64 and keeps the order", async () => {
    const vectors = await embedTexts(
      Array.from({ length: 130 }, (_, i) => String(i)),
      config,
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(vectors.map((vector) => vector[0])).toEqual(vectors.map((_, i) => i));
  });

  it("retries rate limits, server errors and dropped connections", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("slow down", { status: 429 }))
      .mockResolvedValueOnce(new Response("oops", { status: 503 }))
      .mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await embedTexts(["7"], config)).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("gives up after five attempts", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response("oops", { status: 500 })));
    await expect(embedTexts(["1"], config)).rejects.toThrow("500");
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("does not retry a bad key, an empty balance or a missing key", async () => {
    fetchMock.mockResolvedValueOnce(new Response("bad key", { status: 401 }));
    await expect(embedTexts(["1"], config)).rejects.toThrow(IngestError);
    fetchMock.mockResolvedValueOnce(new Response("insufficient_quota", { status: 429 }));
    await expect(embedTexts(["1"], config)).rejects.toThrow("out of credit");
    await expect(embedTexts(["1"], { ...config, apiKey: "" })).rejects.toThrow("LLM_API_KEY");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
