import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { databaseEnvSchema, parseEnv } from "@nexa/shared";
import { createDb } from "./client";

/** Connects using the root .env. For command-line scripts only. */
export function connect() {
  const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  return createDb(parseEnv(databaseEnvSchema, process.env).DATABASE_URL);
}
