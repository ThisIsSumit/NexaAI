import { forWorkspace, getDefaultWorkspace, getDemoWorkspace } from "@nexa/db";
import { cookies } from "next/headers";
import { cache } from "react";
import { auth } from "@/auth";
import { DEMO_COOKIE } from "@/lib/demo";
import { getDb } from "@/lib/services";

/**
 * The signed-in user, their workspace, and data access limited to that workspace.
 * Visitors who opened the public demo get that workspace, read-only.
 * Returns null when signed out. Pages and API routes call this as well as the middleware,
 * so a gap in the middleware's matcher cannot expose data.
 */
export const getWorkspaceContext = cache(async () => {
  const user = (await auth())?.user;
  const { db } = getDb();
  if (!user?.id) {
    const demo = (await cookies()).has(DEMO_COOKIE) ? await getDemoWorkspace(db) : null;
    return (
      demo && {
        user: { id: null, name: "Demo", email: null },
        workspace: demo,
        data: forWorkspace(db, demo.id, { readOnly: true }),
        demo: true,
      }
    );
  }
  const workspace = await getDefaultWorkspace(db, user.id);
  if (!workspace) throw new Error("Signed-in user has no workspace");
  const { id, name, email } = user;
  return {
    user: { id, name, email },
    workspace,
    data: forWorkspace(db, workspace.id),
    demo: false,
  };
});

/** The account as the header shows it. */
export const shellUser = ({
  user: { name, email },
  demo,
}: NonNullable<Awaited<ReturnType<typeof getWorkspaceContext>>>) => ({
  name: name || email || "",
  email: email ?? "",
  demo,
});
