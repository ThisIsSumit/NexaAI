"use server";

import { checkPassword, confirmEmail, createSession, setPassword, signUp } from "@nexa/db";
import {
  callbackUrlSchema,
  codeSchema,
  forgotSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@nexa/shared";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { SESSION_COOKIE, signIn, usesHttps } from "@/auth";
import { ApiError } from "@/lib/api-error";
import {
  accountKey,
  clearPending,
  getPending,
  sendCode,
  setPending,
  spendCode,
  type Pending,
} from "@/lib/codes";
import { visitorId } from "@/lib/demo";
import { enforceLimit, limits, type Limit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report";
import { getDb, getRedis } from "@/lib/services";

export interface FormState {
  error?: string;
  /** Good news, such as a new code being on its way. */
  notice?: string;
  /** Put back in the form, because React clears it after each try. */
  email?: string;
  code?: string;
}

const EXPIRED = "This page has expired. Go back and ask for a new code.";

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

const limitVisitor = async (limit: Limit) =>
  enforceLimit(getRedis(), limit, visitorId(await headers()));

/** Remembers who the code is for, emails it, and returns the page that asks for it. */
async function askForCode(pending: Pending) {
  await limitVisitor(limits.codeEmailsPerVisitor);
  await sendCode(pending);
  await setPending(pending);
  return pending.purpose === "verify" ? "/verify" : "/reset";
}

/** Runs the work and goes to the page it returns. Problems come back to the form instead. */
async function goOrExplain(state: FormState, work: () => Promise<string>): Promise<FormState> {
  let next: string;
  try {
    next = await work();
  } catch (error) {
    if (error instanceof ApiError) return { ...state, error: error.message };
    reportError("Sign-in failed", error);
    return {
      ...state,
      error: "The account service is temporarily unavailable. Please try again.",
    };
  }
  redirect(next);
}

/** What was typed, short enough to send back. */
function typed(form: FormData, name: string, length: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.slice(0, length) : "";
}

const problemOf = (error: z.ZodError) => error.issues[0]?.message;

export async function signInWithPassword(_: FormState, form: FormData) {
  const state = { email: typed(form, "email", 254) };
  const input = signInSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { ...state, error: problemOf(input.error) };
  const { email, password } = input.data;
  const callbackUrl = callbackUrlSchema.parse(form.get("callbackUrl"));
  return goOrExplain(state, async () => {
    await limitVisitor(limits.signIns);
    // Per account as well, for guesses that come from many addresses.
    await enforceLimit(getRedis(), limits.signInsPerAccount, accountKey(email));
    const account = await checkPassword(getDb().db, email, password);
    if (!account) throw new ApiError(401, "Wrong email or password.");
    if (!account.verified) return askForCode({ purpose: "verify", email, callbackUrl });
    await openSession(account.id);
    return callbackUrl;
  });
}

export async function signUpWithPassword(_: FormState, form: FormData) {
  const state = { email: typed(form, "email", 254) };
  const input = signUpSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { ...state, error: problemOf(input.error) };
  const { email, password } = input.data;
  const callbackUrl = callbackUrlSchema.parse(form.get("callbackUrl"));
  return goOrExplain(state, async () => {
    await limitVisitor(limits.signUps);
    if (!(await signUp(getDb().db, email, password)))
      throw new ApiError(409, "This email already has an account. Sign in instead.");
    return askForCode({ purpose: "verify", email, callbackUrl });
  });
}

/** The answer is the same whether or not the address has an account. */
export async function forgotPassword(_: FormState, form: FormData) {
  const state = { email: typed(form, "email", 254) };
  const input = forgotSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { ...state, error: problemOf(input.error) };
  const { email } = input.data;
  const callbackUrl = callbackUrlSchema.parse(form.get("callbackUrl"));
  return goOrExplain(state, () => askForCode({ purpose: "reset", email, callbackUrl }));
}

export async function verifyEmail(_: FormState, form: FormData) {
  const code = codeSchema.safeParse(form.get("code"));
  if (!code.success) return { error: problemOf(code.error) };
  return goOrExplain({}, async () => {
    const pending = await getPending("verify");
    if (!pending) throw new ApiError(400, EXPIRED);
    await spendCode(pending, code.data);
    const userId = await confirmEmail(getDb().db, pending.email);
    if (!userId) throw new ApiError(400, EXPIRED);
    await openSession(userId);
    await clearPending();
    return pending.callbackUrl;
  });
}

export async function resetPassword(_: FormState, form: FormData) {
  const state = { code: typed(form, "code", 20) };
  // Both are checked before the code is used up, so a short password does not waste it.
  const code = codeSchema.safeParse(form.get("code"));
  if (!code.success) return { ...state, error: problemOf(code.error) };
  const password = newPasswordSchema.safeParse(form.get("password"));
  if (!password.success) return { ...state, error: problemOf(password.error) };
  return goOrExplain(state, async () => {
    const pending = await getPending("reset");
    if (!pending) throw new ApiError(400, EXPIRED);
    await spendCode(pending, code.data);
    await openSession(await setPassword(getDb().db, pending.email, password.data));
    await clearPending();
    return pending.callbackUrl;
  });
}

export async function resendCode(_: FormState, form: FormData): Promise<FormState> {
  try {
    const pending = await getPending(form.get("purpose") === "reset" ? "reset" : "verify");
    if (!pending) return { error: EXPIRED };
    await askForCode(pending);
    return { notice: "We've sent a new code. Older ones no longer work." };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    reportError("Sign-in failed", error);
    return { error: "The account service is temporarily unavailable. Please try again." };
  }
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: callbackUrlSchema.parse(formData.get("callbackUrl")) });
}
