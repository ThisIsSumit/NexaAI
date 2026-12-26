import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { asc, eq } from "drizzle-orm";
import type { Database } from "./client";
import { accounts, sessions, users, verificationTokens, workspaces } from "./schema";

export const DEFAULT_WORKSPACE_NAME = "My workspace";

/** Creates both rows or neither, so a user can never exist without a workspace. */
export async function createUserWithWorkspace(
  db: Database,
  user: Pick<typeof users.$inferInsert, "name" | "email" | "emailVerified" | "image">,
  workspaceName = DEFAULT_WORKSPACE_NAME,
) {
  return db.transaction(async (tx) => {
    const { name, email, emailVerified, image } = user;
    const [created] = await tx
      .insert(users)
      .values({ name, email, emailVerified, image })
      .returning();
    if (!created) throw new Error("User was not created");
    await tx.insert(workspaces).values({ ownerId: created.id, name: workspaceName });
    return created;
  });
}

/** Auth.js storage. It creates a user on first sign-in, whichever provider they use. */
export function createAuthAdapter(db: Database) {
  return {
    ...DrizzleAdapter(db, {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
    createUser: (user: Parameters<typeof createUserWithWorkspace>[1]) =>
      createUserWithWorkspace(db, user),
  };
}

/** The user's first workspace. */
export async function getDefaultWorkspace(db: Database, userId: string) {
  const [workspace] = await db
    .select({ id: workspaces.id, name: workspaces.name })
    .from(workspaces)
    .where(eq(workspaces.ownerId, userId))
    .orderBy(asc(workspaces.createdAt), asc(workspaces.id))
    .limit(1);
  return workspace ?? null;
}

/** The public demo, or null when it has not been seeded. */
export async function getDemoWorkspace(db: Database) {
  const [workspace] = await db
    .select({ id: workspaces.id, name: workspaces.name })
    .from(workspaces)
    .where(eq(workspaces.isDemo, true));
  return workspace ?? null;
}
