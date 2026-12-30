import { and, eq, gt, lt, or } from "drizzle-orm";
import type { Database } from "./client";
import { users, verificationTokens } from "./schema";

/** Replaces any earlier code with the same identifier, so only the newest email works. */
export async function saveCode(db: Database, identifier: string, token: string, expires: Date) {
  await db.transaction(async (tx) => {
    await tx
      .delete(verificationTokens)
      .where(
        or(
          eq(verificationTokens.identifier, identifier),
          lt(verificationTokens.expires, new Date()),
        ),
      );
    await tx.insert(verificationTokens).values({ identifier, token, expires });
  });
}

/** True once for the right code. Deleting it in the same statement means it cannot be reused. */
export async function takeCode(db: Database, identifier: string, token: string) {
  const taken = await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, identifier),
        eq(verificationTokens.token, token),
        gt(verificationTokens.expires, new Date()),
      ),
    )
    .returning({ identifier: verificationTokens.identifier });
  return taken.length > 0;
}

export async function hasAccount(db: Database, email: string) {
  const found = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  return found.length > 0;
}

/** Records that the address belongs to the account's owner. Returns the user's id. */
export async function confirmEmail(db: Database, email: string) {
  const [user] = await db
    .update(users)
    .set({ emailVerified: new Date() })
    .where(eq(users.email, email))
    .returning({ id: users.id });
  return user?.id ?? null;
}
