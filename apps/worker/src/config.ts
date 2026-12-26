import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  databaseEnvSchema,
  embeddingEnvSchema,
  parseEnv,
  redisEnvSchema,
  storageEnvSchema,
} from "@nexa/shared";

// Both src/ and dist/ sit three levels below the repo root.
const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const sentryDsn = process.env.SENTRY_DSN;
export const redisUrl = parseEnv(redisEnvSchema, process.env).REDIS_URL;
export const connection = { url: redisUrl };

/** Checked at startup, so a bad setting stops the worker instead of failing every document. */
export function loadIngestConfig() {
  return {
    databaseUrl: parseEnv(databaseEnvSchema, process.env).DATABASE_URL,
    storage: parseEnv(storageEnvSchema, process.env),
    embedding: parseEnv(embeddingEnvSchema, process.env),
  };
}
