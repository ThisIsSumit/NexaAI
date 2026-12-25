import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv, redisEnvSchema } from "@nexa/shared";

// Both src/ and dist/ sit three levels below the repo root.
const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const connection = { url: parseEnv(redisEnvSchema, process.env).REDIS_URL };
