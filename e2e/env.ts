import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const WEB_PORT = 3100;
export const AI_PORT = 4010;
export const baseURL = `http://localhost:${WEB_PORT}`;
export const ADMIN = "admin@e2e.test";
export const PASSWORD = "only-for-the-tests";

/** Beside the development database, on the same server, so tests never touch your documents. */
export const DATABASE = "nexa_e2e";
const { DATABASE_URL, REDIS_URL } = process.env;
if (!DATABASE_URL || !REDIS_URL)
  throw new Error("Set DATABASE_URL and REDIS_URL. Copying .env.example to .env is enough.");
export const serverUrl = DATABASE_URL;
const database = new URL(DATABASE_URL);
database.pathname = `/${DATABASE}`;
const redis = new URL(REDIS_URL);
redis.pathname = "/1";

/** What the app runs with. These win over .env, so no test can reach a paid service. */
export const testEnv = {
  DATABASE_URL: database.href,
  REDIS_URL: redis.href,
  AUTH_URL: baseURL,
  AUTH_SECRET: "only-for-the-end-to-end-tests-0123456789",
  AUTH_GOOGLE_ID: "",
  AUTH_GOOGLE_SECRET: "",
  ADMIN_EMAILS: ADMIN,
  EMBEDDING_API_URL: `http://127.0.0.1:${AI_PORT}/v1`,
  EMBEDDING_API_KEY: "test",
  EMBEDDING_REQUESTS_PER_MINUTE: "1000",
  EMBEDDING_TOKENS_PER_MINUTE: "1000000",
  CHAT_API_URL: `http://127.0.0.1:${AI_PORT}`,
  LLM_API_KEY: "test",
  BREVO_API_KEY: "test",
  BREVO_API_URL: `http://127.0.0.1:${AI_PORT}/v3`,
  EMAIL_FROM: "Nexa <nexa@e2e.test>",
  SENTRY_DSN: "",
};
