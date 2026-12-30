import { createDb } from "@nexa/db";
import { databaseEnvSchema, parseEnv, redisEnvSchema } from "@nexa/shared";
import { attachDatabasePool } from "@vercel/functions/db-connections";
import { Redis } from "ioredis";

// Kept on globalThis so hot reloads in development reuse connections.
const store = globalThis as typeof globalThis & {
  nexaDb?: ReturnType<typeof createDb>;
  nexaRedis?: Redis;
};

export function getDb() {
  if (!store.nexaDb) {
    store.nexaDb = createDb(parseEnv(databaseEnvSchema, process.env).DATABASE_URL);
    // Lets Vercel close idle connections before it suspends a function. Does nothing elsewhere.
    attachDatabasePool(store.nexaDb.pool);
  }
  return store.nexaDb;
}

export function getRedis() {
  if (!store.nexaRedis) {
    const redis = new Redis(parseEnv(redisEnvSchema, process.env).REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 2_000,
      commandTimeout: 2_500,
      maxRetriesPerRequest: 1,
    });
    redis.on("error", (error: Error) => console.error("Redis error:", error.message || error));
    store.nexaRedis = redis;
  }
  return store.nexaRedis;
}
