import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// One .env at the repo root serves every app. Variables that are already set win.
const root = path.resolve(process.cwd(), "../..");
const envFile = path.join(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const nextConfig: NextConfig = {
  transpilePackages: ["@nexa/db", "@nexa/shared"],
  serverExternalPackages: ["bullmq", "@sentry/node"],
  outputFileTracingRoot: root,
  // The root ESLint config covers this app through `pnpm lint`.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
