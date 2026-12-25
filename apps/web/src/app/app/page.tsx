import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { Logo } from "@/components/logo";
import { getWorkspaceContext } from "@/lib/workspace";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/signin" });
}

/** Placeholder until the workspace screens are built. */
export default async function WorkspacePage() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin");

  return (
    <div className="min-h-dvh">
      <header className="flex h-15 items-center gap-6 border-b border-border px-4">
        <Logo />
        <span className="text-sm text-muted">{context.workspace.name}</span>
        <form action={signOutAction} className="ml-auto">
          <button className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-1.5 text-sm">
            Sign out
          </button>
        </form>
      </header>
      <main className="p-6">
        <p className="text-muted">Signed in as {context.user.email}</p>
      </main>
    </div>
  );
}
