import { createHash } from "node:crypto";
import {
  EMBEDDING_DIMENSIONS,
  EmbeddingApiError,
  questionSchema,
  requestEmbeddings,
  type EmbeddingService,
} from "@nexa/shared";
import { z } from "zod";
import { RetrievalError } from "./errors";

export const CACHE_SECONDS = 24 * 60 * 60;
const TIMEOUT_MS = 10_000;

const vectorSchema = z.array(z.number()).length(EMBEDDING_DIMENSIONS);

/** The part of Redis this needs. */
export interface VectorCache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>;
}

/** Includes the model, so changing it never returns vectors from the old one. */
export const cacheKey = (model: string, question: string) =>
  `nexa:query-embedding:${model}:${createHash("sha256").update(question).digest("hex")}`;

async function readCache(cache: VectorCache, key: string) {
  try {
    const cached = await cache.get(key);
    return cached === null ? null : vectorSchema.parse(JSON.parse(cached));
  } catch (error) {
    // The cache only saves time and tokens, so search carries on without it.
    console.error("Could not read a cached question embedding:", error);
    return null;
  }
}

function explain(error: unknown) {
  const status = error instanceof EmbeddingApiError ? error.status : null;
  if (status === 401 || status === 403)
    return "The embedding service refused the key. Check EMBEDDING_API_KEY.";
  if (status === 402) return "The embedding service's free allowance or credit has run out.";
  if (status === 429) return "Too many requests right now. Please wait a minute and try again.";
  return "Search is unavailable right now. Please try again.";
}

export async function embedQuery(
  question: string,
  { cache, service }: { cache: VectorCache; service: EmbeddingService },
): Promise<number[]> {
  const text = questionSchema.parse(question);
  const key = cacheKey(service.model, text);
  const cached = await readCache(cache, key);
  if (cached) return cached;

  if (!service.apiKey)
    throw new RetrievalError("Search isn't set up yet: EMBEDDING_API_KEY is missing.");
  let vector: number[];
  try {
    [vector] = (await requestEmbeddings([text], "query", service, TIMEOUT_MS)) as [number[]];
  } catch (error) {
    throw new RetrievalError(explain(error), { cause: error });
  }
  await cache.set(key, JSON.stringify(vector), "EX", CACHE_SECONDS).catch((error: unknown) => {
    console.error("Could not cache a question embedding:", error);
  });
  return vector;
}
