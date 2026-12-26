import { forWorkspace, getDefaultWorkspace } from "@nexa/db";
import { cache } from "react";
import { auth } from "@/auth";
import { getDb } from "@/lib/services";

/**
 * The signed-in user, their workspace, and data access limited to that workspace.
 * Returns null when signed out. Pages and API routes call this as well as the middleware,
 * so a gap in the middleware's matcher cannot expose data.
 */
export const getWorkspaceContext = cache(async () => {
  const user = (await auth())?.user;
  if (!user?.id) return null;
  const { db } = getDb();
  const workspace = await getDefaultWorkspace(db, user.id);
  if (!workspace) throw new Error("Signed-in user has no workspace");
  return { user, workspace, data: forWorkspace(db, workspace.id) };
});

/** The account as the header shows it. */
export const shellUser = ({ name, email }: { name?: string | null; email?: string | null }) => ({
  name: name || email || "",
  email: email ?? "",
});
