import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { credentialsSchema } from "@nexa/shared";
import { connect } from "./connect";
import { setPassword } from "./passwords";

// Usage: pnpm auth:set-password you@example.com

async function askPassword() {
  process.stdout.write("New password (not shown while you type): ");
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const terminal = Boolean(process.stdin.isTTY);
  const lines = createInterface({ input: process.stdin, output: silent, terminal });
  const password = await lines.question("");
  lines.close();
  process.stdout.write("\n");
  return password;
}

const input = credentialsSchema.safeParse({
  email: process.argv[2] ?? "",
  password: await askPassword(),
});
if (!input.success) {
  console.error(input.error.issues[0]?.message);
  process.exit(1);
}
const { db, pool } = connect();
try {
  await setPassword(db, input.data.email, input.data.password);
  console.log(`Password set for ${input.data.email}. Every device was signed out.`);
} finally {
  await pool.end();
}
