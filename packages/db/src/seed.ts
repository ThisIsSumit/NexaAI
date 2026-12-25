import { eq } from "drizzle-orm";
import { connect } from "./connect";
import { users } from "./schema";
import { createUserWithWorkspace } from "./users";

const email = "demo@example.com";

const { db, pool } = connect();
try {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) {
    console.log(`${email} already exists. Nothing to do.`);
  } else {
    await createUserWithWorkspace(db, { email, name: "Demo User" }, "Demo workspace");
    console.log(`Created ${email} with "Demo workspace".`);
  }
} finally {
  await pool.end();
}
