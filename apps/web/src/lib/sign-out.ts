"use server";

import { cookies } from "next/headers";
import { auth, signOut } from "@/auth";
import { DEMO_COOKIE } from "@/lib/demo";
import { redirect } from "next/navigation";

export async function signOutAction() {
  (await cookies()).delete(DEMO_COOKIE);
  if (!(await auth())) redirect("/signin");
  await signOut({ redirectTo: "/signin" });
}
