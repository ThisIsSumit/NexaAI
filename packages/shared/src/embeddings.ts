import { z } from "zod";

/**
 * chunks.embedding is vector(EMBEDDING_DIMENSIONS), so the model and the column must agree.
 * To change model: update both constants, generate a migration, and re-embed every chunk.
 */
export const EMBEDDING_MODEL = "voyage-4";
export const EMBEDDING_DIMENSIONS = 1024;

export const embeddingEnvSchema = z.object({
  EMBEDDING_MODEL: z.literal(EMBEDDING_MODEL),
  /** MongoDB's Voyage AI service. Keys made on voyageai.com need https://api.voyageai.com/v1. */
  EMBEDDING_API_URL: z.url().default("https://ai.mongodb.com/v1"),
  /** May be blank, in which case documents fail with a clear message. */
  EMBEDDING_API_KEY: z.string().default(""),
  /**
   * The defaults suit accounts without a payment method. Their stated limit is 10,000 tokens a
   * minute, but in practice requests of about 8,600 are refused and 6,500 accepted.
   */
  EMBEDDING_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).default(3),
  EMBEDDING_TOKENS_PER_MINUTE: z.coerce.number().int().min(1_000).default(7_000),
});

export interface EmbeddingService {
  url: string;
  apiKey: string;
  model: string;
}

/** The service answered with an error status. The message holds details for the log only. */
export class EmbeddingApiError extends Error {
  constructor(
    readonly status: number,
    details: string,
    readonly retryAfterMs: number,
  ) {
    super(`Embeddings API answered ${status}: ${details.slice(0, 500)}`);
    this.name = "EmbeddingApiError";
  }
}

const embeddingResponseSchema = z.object({
  data: z.array(
    z.object({
      index: z.int().nonnegative(),
      embedding: z.array(z.number()).length(EMBEDDING_DIMENSIONS),
    }),
  ),
});

/**
 * Sends one request and returns the vectors in the order of `input`. Passages and questions go
 * through here, so they always share a model and size. Voyage needs to know which is which.
 */
export async function requestEmbeddings(
  input: string[],
  inputType: "document" | "query",
  service: EmbeddingService,
  timeoutMs: number,
): Promise<number[][]> {
  const response = await fetch(`${service.url.replace(/\/$/, "")}/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${service.apiKey}` },
    body: JSON.stringify({
      model: service.model,
      input,
      input_type: inputType,
      output_dimension: EMBEDDING_DIMENSIONS,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok)
    throw new EmbeddingApiError(
      response.status,
      await response.text(),
      Number(response.headers.get("retry-after")) * 1_000 || 0,
    );
  const vectors = new Array<number[] | undefined>(input.length).fill(undefined);
  for (const { index, embedding } of embeddingResponseSchema.parse(await response.json()).data)
    vectors[index] = embedding;
  if (vectors.length !== input.length || vectors.includes(undefined))
    throw new Error("Embeddings response does not match the request");
  return vectors as number[][];
}
