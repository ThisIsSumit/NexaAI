"use server";

import { callbackUrlSchema, signInEmailSchema } from "@nexa/shared";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";

function backToSignIn(error: string, callbackUrl: string): never {
  redirect(`/signin?${new URLSearchParams({ error, callbackUrl }).toString()}`);
}

export async function signInWithEmail(formData: FormData) {
  const redirectTo = callbackUrlSchema.parse(formData.get("callbackUrl"));
  const parsed = signInEmailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) backToSignIn("InvalidEmail", redirectTo);
  try {
    await signIn("nodemailer", { email: parsed.data.email, redirectTo });
  } catch (error) {
    // A successful sign-in also throws, to redirect. Only Auth.js errors are failures.
    if (error instanceof AuthError) backToSignIn(error.type, redirectTo);
    throw error;
  }
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: callbackUrlSchema.parse(formData.get("callbackUrl")) });
}
