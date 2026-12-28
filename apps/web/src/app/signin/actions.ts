"use server";

import { createHash } from "node:crypto";
import { checkPassword, createSession, signUp } from "@nexa/db";
import { callbackUrlSchema, signInSchema, signUpSchema } from "@nexa/shared";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { SESSION_COOKIE, signIn, usesHttps } from "@/auth";
import { ApiError } from "@/lib/api-error";
import { visitorId } from "@/lib/demo";
import { enforceLimit, limits, type Limit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report";
import { getDb, getRedis } from "@/lib/services";

export interface FormState {
  error?: string;
  /** Put back in the form, because React clears it after each try. */
  email?: string;
}

async function openSession(userId: string) {
  const { sessionToken, expires } = await createSession(getDb().db, userId);
  (await cookies()).set(SESSION_COOKIE(), sessionToken, {
    expires,
    httpOnly: true,
    sameSite: "lax",
    secure: usesHttps(),
    path: "/",
  });
}

/** Checks the form and the limits, and signs in as the user that `authenticate` returns. */
async function submit(
  form: FormData,
  schema: typeof signInSchema | typeof signUpSchema,
  limit: Limit,
  authenticate: (input: z.infer<typeof signInSchema>) => Promise<string>,
): Promise<FormState> {
  const typed = form.get("email");
  const email = typeof typed === "string" ? typed.slice(0, 254) : "";
  const input = schema.safeParse({ email: typed, password: form.get("password") });
  if (!input.success) return { email, error: input.error.issues[0]?.message };
  try {
    await enforceLimit(getRedis(), limit, visitorId(await headers()));
    await openSession(await authenticate(input.data));
  } catch (error) {
    if (error instanceof ApiError) return { email, error: error.message };
    reportError("Sign-in failed", error);
    return { email, error: "The account service is temporarily unavailable. Please try again." };
  }
  redirect(callbackUrlSchema.parse(form.get("callbackUrl")));
}

export async function signInWithPassword(_: FormState, form: FormData) {
  return submit(form, signInSchema, limits.signIns, async ({ email, password }) => {
    // Per account as well, for guesses that come from many addresses.
    const account = createHash("sha256").update(email).digest("hex");
    await enforceLimit(getRedis(), limits.signInsPerAccount, account);
    const userId = await checkPassword(getDb().db, email, password);
    if (!userId) throw new ApiError(401, "Wrong email or password.");
    return userId;
  });
}

export async function signUpWithPassword(_: FormState, form: FormData) {
  return submit(form, signUpSchema, limits.signUps, async ({ email, password }) => {
    const userId = await signUp(getDb().db, email, password);
    if (!userId) throw new ApiError(409, "This email already has an account. Sign in instead.");
    return userId;
  });
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: callbackUrlSchema.parse(formData.get("callbackUrl")) });
}
