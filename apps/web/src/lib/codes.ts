import { createHash, createHmac, randomInt } from "node:crypto";
import { hasAccount, saveCode, takeCode } from "@nexa/db";
import { callbackUrlSchema } from "@nexa/shared";
import { cookies } from "next/headers";
import { z } from "zod";
import { usesHttps } from "@/auth";
import { ApiError } from "@/lib/api-error";
import { sendEmail } from "@/lib/email";
import { enforceLimit, limits } from "@/lib/rate-limit";
import { reportError } from "@/lib/report";
import { getDb, getRedis } from "@/lib/services";

const COOKIE = "nexa-code";
const MINUTES = 10;

const pendingSchema = z.object({
  purpose: z.enum(["verify", "reset"]),
  email: z.string(),
  callbackUrl: callbackUrlSchema,
});
/** Who the code page is for. It is no secret: only the emailed code opens the account. */
export type Pending = z.infer<typeof pendingSchema>;
type Purpose = Pending["purpose"];

const emails = {
  verify: { subject: "is your Nexa code", action: "confirm your email address" },
  reset: { subject: "is your Nexa password reset code", action: "choose a new password" },
};

const identifierOf = (purpose: Purpose, email: string) => `${purpose}:${email}`;

/** Keyed, because a plain hash of six digits could be reversed by trying them all. */
const tokenOf = (purpose: Purpose, email: string, code: string) =>
  createHmac("sha256", process.env.AUTH_SECRET ?? "")
    .update(`${purpose}:${email}:${code}`)
    .digest("hex");

/** Rate-limit keys hold no addresses. */
export const accountKey = (email: string) => createHash("sha256").update(email).digest("hex");

/** Emails a new code. An unknown address gets none, and the caller is not told. */
export async function sendCode({ purpose, email }: Pick<Pending, "purpose" | "email">) {
  await enforceLimit(getRedis(), limits.codeEmails, accountKey(email));
  const { db } = getDb();
  if (!(await hasAccount(db, email))) return;
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const expires = new Date(Date.now() + MINUTES * 60 * 1000);
  await saveCode(db, identifierOf(purpose, email), tokenOf(purpose, email, code), expires);

  const { subject, action } = emails[purpose];
  const before = `Use this code to ${action}:`;
  const after = `It works for ${MINUTES} minutes. If you didn't ask for it, you can ignore this email. Never share the code with anyone.`;
  try {
    await sendEmail({
      to: email,
      subject: `${code} ${subject}`,
      text: `${before}\n\n${code}\n\n${after}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:440px;margin:0 auto;padding:24px;color:#111"><p style="font-size:18px;font-weight:bold">Nexa</p><p>${before}</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:24px 0">${code}</p><p style="color:#555;font-size:14px">${after}</p></div>`,
    });
  } catch (error) {
    reportError("Email failed", error);
    throw new ApiError(503, "We couldn't send the email. Please try again in a few minutes.");
  }
}

/** Uses up the code, or throws. Tries are counted per account, whoever is guessing. */
export async function spendCode({ purpose, email }: Pending, code: string) {
  await enforceLimit(getRedis(), limits.codeTries, `${purpose}:${accountKey(email)}`);
  const token = tokenOf(purpose, email, code);
  if (!(await takeCode(getDb().db, identifierOf(purpose, email), token)))
    throw new ApiError(400, "That code is wrong or has expired. Check the newest email.");
}

export async function setPending(pending: Pending) {
  (await cookies()).set(COOKIE, JSON.stringify(pending), {
    maxAge: 60 * 60,
    httpOnly: true,
    sameSite: "lax",
    secure: usesHttps(),
    path: "/",
  });
}

export async function getPending(purpose: Purpose) {
  try {
    const value: unknown = JSON.parse((await cookies()).get(COOKIE)?.value ?? "");
    const pending = pendingSchema.parse(value);
    return pending.purpose === purpose ? pending : null;
  } catch {
    return null;
  }
}

export const clearPending = async () => (await cookies()).delete(COOKIE);
