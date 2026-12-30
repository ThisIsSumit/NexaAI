import console from "node:console";
import { existsSync, globSync, readFileSync } from "node:fs";
import process from "node:process";

// Fails when a secret, or something that looks like one, is in the code that browsers download.
// Run it after `pnpm build`.

if (existsSync(".env")) process.loadEnvFile(".env");

const SECRETS = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "REDIS_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AUTH_SECRET",
  "AUTH_GOOGLE_SECRET",
  "BREVO_API_KEY",
  "EMBEDDING_API_KEY",
  "LLM_API_KEY",
];
const PATTERNS = {
  "a Google key": /AIza[\w-]{30,}/,
  "an AWS key": /\bAKIA[A-Z0-9]{16}\b/,
  "a private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  "a connection string": /\b(?:postgres(?:ql)?|rediss?|smtps?):\/\/[^\s"'`]*:[^\s"'`]*@/,
};

const files = globSync("apps/web/.next/static/**/*.{js,css,map,json}");
if (files.length === 0) throw new Error("Nothing to check. Run `pnpm build` first.");

// Short values, such as "nexa", would match by accident.
const values = SECRETS.flatMap((name) => {
  const value = process.env[name];
  return value && value.length >= 8 ? [[name, value]] : [];
});
const problems = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const [name, value] of values)
    if (text.includes(value)) problems.push(`${file} contains the value of ${name}`);
  for (const [name, pattern] of Object.entries(PATTERNS))
    if (pattern.test(text)) problems.push(`${file} contains ${name}`);
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `No secrets in ${files.length} files. Looked for ${values.length} values from the environment.`,
);
