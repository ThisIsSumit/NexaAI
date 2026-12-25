import { z } from "zod";

/**
 * chunks.embedding is vector(EMBEDDING_DIMENSIONS), so the model and the column must agree.
 * To change model: update both constants, generate a migration, and re-embed every chunk.
 */
export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

export const embeddingEnvSchema = z.object({
  EMBEDDING_MODEL: z.literal(EMBEDDING_MODEL),
  /** Any API compatible with OpenAI's /embeddings endpoint. */
  EMBEDDING_API_URL: z.url().default("https://api.openai.com/v1"),
  /** May be blank, in which case documents fail with a clear message. */
  LLM_API_KEY: z.string().default(""),
});
