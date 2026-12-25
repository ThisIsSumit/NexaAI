import { setTimeout as sleep } from "node:timers/promises";
import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { z } from "zod";
import { IngestError } from "./errors";

export const EMBEDDING_BATCH = 64;
const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;
const TIMEOUT_MS = 60_000;

const responseSchema = z.object({
  data: z.array(
    z.object({
      index: z.int().nonnegative(),
      embedding: z.array(z.number()).length(EMBEDDING_DIMENSIONS),
    }),
  ),
});

export interface EmbeddingConfig {
  url: string;
  apiKey: string;
  model: string;
  /** Tests shorten this. */
  baseDelayMs?: number;
}

/** Exponential backoff with jitter, or longer when the server asks for it. */
function delayFor(attempt: number, baseMs: number, retryAfter: string | null) {
  const backoff = baseMs * 2 ** (attempt - 1) * (0.5 + Math.random() / 2);
  const requested = Number(retryAfter) * 1_000 || 0;
  return Math.min(MAX_DELAY_MS, Math.max(backoff, requested));
}

async function embedBatch(input: string[], config: EmbeddingConfig): Promise<number[][]> {
  for (let attempt = 1; ; attempt += 1) {
    let problem: string;
    let retryAfter: string | null = null;
    try {
      const response = await fetch(`${config.url.replace(/\/$/, "")}/embeddings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({ model: config.model, input }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) {
        const vectors = new Array<number[] | undefined>(input.length).fill(undefined);
        for (const { index, embedding } of responseSchema.parse(await response.json()).data)
          vectors[index] = embedding;
        if (vectors.length !== input.length || vectors.includes(undefined))
          throw new Error("Embeddings response does not match the request");
        return vectors as number[][];
      }
      const body = (await response.text()).slice(0, 500);
      problem = `Embeddings API answered ${response.status}: ${body}`;
      retryAfter = response.headers.get("retry-after");
      const outOfQuota = body.includes("insufficient_quota");
      if (outOfQuota || (response.status < 500 && ![408, 409, 429].includes(response.status))) {
        console.error(problem);
        throw new IngestError(
          outOfQuota
            ? "The AI service is out of credit, so this file couldn't be processed."
            : "The AI service rejected the request. Check its key and settings.",
        );
      }
    } catch (error) {
      if (error instanceof IngestError) throw error;
      problem = error instanceof Error ? error.message : String(error);
    }
    if (attempt === MAX_ATTEMPTS) throw new Error(problem);
    await sleep(delayFor(attempt, config.baseDelayMs ?? BASE_DELAY_MS, retryAfter));
  }
}

export async function embedTexts(texts: string[], config: EmbeddingConfig): Promise<number[][]> {
  if (!config.apiKey)
    throw new IngestError("The AI service isn't set up yet: LLM_API_KEY is missing.");
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += EMBEDDING_BATCH)
    vectors.push(...(await embedBatch(texts.slice(start, start + EMBEDDING_BATCH), config)));
  return vectors;
}
