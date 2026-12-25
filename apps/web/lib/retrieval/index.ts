import { embeddingEnvSchema, parseEnv, type SearchOptions } from "@nexa/shared";
import { getDb, getRedis } from "@/lib/services";
import { embedQuery as embedQueryWith } from "./embed-query";
import { search as searchWith } from "./search";

export { RetrievalError } from "./errors";
export type { SearchResult } from "./search";

// The modules beside this one take their services as arguments, so tests need none of them.
// This file connects them to the real ones.

export function embedQuery(question: string) {
  const env = parseEnv(embeddingEnvSchema, process.env);
  return embedQueryWith(question, {
    cache: getRedis(),
    service: {
      url: env.EMBEDDING_API_URL,
      apiKey: env.EMBEDDING_API_KEY,
      model: env.EMBEDDING_MODEL,
    },
  });
}

/** `workspaceId` must come from the session, never from the request. */
export const search = (workspaceId: string, question: string, options: SearchOptions = {}) =>
  searchWith(workspaceId, question, options, { db: getDb().db, embedQuery });
