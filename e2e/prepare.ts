import { execSync, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { ADMIN, AI_PORT, DATABASE, PASSWORD, serverUrl, testEnv } from "./env";

// Gives the tests a fresh database with the demo workspace in it.

const root = fileURLToPath(new URL("..", import.meta.url));
const run = (command: string, input = "") =>
  execSync(command, {
    cwd: root,
    input,
    stdio: ["pipe", "inherit", "inherit"],
    env: { ...process.env, ...testEnv },
  });

const admin = new pg.Client({ connectionString: serverUrl });
await admin.connect();
await admin.query(`drop database if exists ${DATABASE} with (force)`);
await admin.query(`create database ${DATABASE}`);
await admin.end();
run("pnpm db:migrate");
run(`pnpm auth:set-password ${ADMIN}`, `${PASSWORD}\n`);

const ai = spawn(process.execPath, ["--import", "tsx", "fake-ai.ts"], {
  cwd: fileURLToPath(new URL(".", import.meta.url)),
  stdio: "inherit",
});
try {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (await fetch(`http://127.0.0.1:${AI_PORT}`).catch(() => null)) break;
    await sleep(200);
  }
  run("pnpm db:seed:demo");
} finally {
  ai.kill();
}
