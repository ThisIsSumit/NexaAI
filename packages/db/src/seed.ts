import { eq } from "drizzle-orm";
import { connect } from "./connect";
import { randomBytes } from "node:crypto";
import { hashPassword } from "./passwords";
import { passwords, users } from "./schema";
import { createUserWithWorkspace } from "./users";

const email = "demo@example.com";

const { db, pool } = connect();
try {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) {
    console.log(`${email} already exists. Nothing to do.`);
  } else {
    const password = randomBytes(9).toString("base64url");
    const user = await createUserWithWorkspace(db, { email, name: "Demo User" }, "Demo workspace");
    await db.insert(passwords).values({ userId: user.id, hash: await hashPassword(password) });
    console.log(`Created ${email} with "Demo workspace". Its password is ${password}`);
  }
} finally {
  await pool.end();
}
