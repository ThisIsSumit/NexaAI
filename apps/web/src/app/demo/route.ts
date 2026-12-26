import { getDemoWorkspace } from "@nexa/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE } from "@/lib/demo";
import { getDb } from "@/lib/services";

export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60;

/** Opens the public demo without an account. Someone who is signed in gets their own workspace. */
export async function GET() {
  if (await getDemoWorkspace(getDb().db))
    (await cookies()).set(DEMO_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.AUTH_URL?.startsWith("https:"),
      maxAge: DAY,
      path: "/",
    });
  redirect("/app");
}
