import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { AppShell } from "@/components/shell/app-shell";
import { getWorkspaceContext } from "@/lib/workspace";

export const metadata: Metadata = { title: "Workspace · Nexa" };

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/signin" });
}

export default async function WorkspacePage() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin");

  const email = context.user.email ?? "";
  return <AppShell user={{ name: context.user.name || email, email }} signOut={signOutAction} />;
}
