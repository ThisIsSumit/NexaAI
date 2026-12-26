import { defineConfig, devices } from "@playwright/test";
import { AI_PORT, baseURL, testEnv, WEB_PORT } from "./env";

const env = { ...(process.env as Record<string, string>), ...testEnv };

export default defineConfig({
  testDir: "tests",
  outputDir: "test-results",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: [
    { command: "node --import tsx fake-ai.ts", url: `http://127.0.0.1:${AI_PORT}`, env },
    {
      command: "node ../apps/worker/dist/index.js",
      wait: { stdout: /"queue":"nexa-ingest".*worker listening/ },
      stdout: process.env.CI ? "pipe" : "ignore",
      env,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    },
    {
      command: `pnpm --filter @nexa/web start -p ${WEB_PORT}`,
      url: `${baseURL}/api/health`,
      env,
    },
  ],
});
