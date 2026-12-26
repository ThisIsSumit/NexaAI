import { setTimeout as sleep } from "node:timers/promises";
import { EmbeddingApiError, requestEmbeddings, type EmbeddingService } from "@nexa/shared";
import { log } from "../log";
import { IngestError, ServiceError } from "./errors";
import type { RateLimiter } from "./rate-limit";
import { countTokens } from "./tokens";

export const EMBEDDING_BATCH = 64;
/** The service refuses larger requests, whatever the account's limits. */
const MAX_REQUEST_TOKENS = 100_000;
/** Voyage counts tokens a little differently from our tokenizer, so leave some room. */
const TOKEN_MARGIN = 1.2;
const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 1_000;
/** Limits are per minute, so retrying a refused request within seconds would waste attempts. */
const RATE_LIMIT_DELAY_MS = 20_000;
const MAX_DELAY_MS = 60_000;
const TIMEOUT_MS = 60_000;

export interface EmbeddingConfig extends EmbeddingService {
  /** Shared by every job, because the limits apply to the whole account. */
  limiter: RateLimiter;
  /** Tests shorten these. */
  baseDelayMs?: number;
  rateLimitDelayMs?: number;
}

interface Batch {
  input: string[];
  tokens: number;
}

/** Up to 64 passages each, or fewer when that would exceed the tokens allowed per minute. */
export function makeBatches(texts: string[], tokenLimit: number): Batch[] {
  const batches: Batch[] = [];
  for (const text of texts) {
    const tokens = Math.ceil(countTokens(text) * TOKEN_MARGIN);
    const last = batches.at(-1);
    if (last && last.input.length < EMBEDDING_BATCH && last.tokens + tokens <= tokenLimit) {
      last.input.push(text);
      last.tokens += tokens;
    } else {
      batches.push({ input: [text], tokens });
    }
  }
  return batches;
}

async function embedBatch({ input, tokens }: Batch, config: EmbeddingConfig): Promise<number[][]> {
  for (let attempt = 1; ; attempt += 1) {
    let problem: string;
    let minimumDelay = 0;
    await config.limiter.acquire(tokens);
    try {
      return await requestEmbeddings(input, "document", config, TIMEOUT_MS);
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
      if (error instanceof EmbeddingApiError) {
        const { status, retryAfterMs } = error;
        log.warn({ status, attempt, tokens }, "embedding request refused");
        if (status === 401 || status === 403)
          throw new IngestError("The embedding service refused the key. Check EMBEDDING_API_KEY.");
        if (status === 402)
          throw new IngestError("The embedding service's free allowance or credit has run out.");
        if (status < 500 && ![408, 409, 429].includes(status))
          throw new IngestError("The embedding service rejected the request. Check its settings.");
        if (status === 429)
          minimumDelay = Math.max(config.rateLimitDelayMs ?? RATE_LIMIT_DELAY_MS, retryAfterMs);
      }
    }
    if (attempt === MAX_ATTEMPTS)
      throw new ServiceError("The embedding service is busy or unavailable. Please try again.", {
        cause: problem,
      });
    // Exponential backoff with jitter.
    const base = config.baseDelayMs ?? BASE_DELAY_MS;
    const backoff = base * 2 ** (attempt - 1) * (0.5 + Math.random() / 2);
    await sleep(Math.min(MAX_DELAY_MS, Math.max(backoff, minimumDelay)));
  }
}

/** Embeds passages for storage. */
export async function embedDocuments(
  texts: string[],
  config: EmbeddingConfig,
): Promise<number[][]> {
  if (!config.apiKey)
    throw new IngestError("The embedding service isn't set up yet: EMBEDDING_API_KEY is missing.");
  const tokenLimit = Math.min(MAX_REQUEST_TOKENS, config.limiter.tokensPerWindow);
  const vectors: number[][] = [];
  for (const batch of makeBatches(texts, tokenLimit))
    vectors.push(...(await embedBatch(batch, config)));
  return vectors;
}
