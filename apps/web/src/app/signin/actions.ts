"use server";

import { callbackUrlSchema, signInEmailSchema } from "@nexa/shared";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "@/auth";

function backToSignIn(error: string, callbackUrl: string): never {
  redirect(`/signin?${new URLSearchParams({ error, callbackUrl }).toString()}`);
}

export async function signInWithEmail(formData: FormData) {
  const redirectTo = callbackUrlSchema.parse(formData.get("callbackUrl"));
  const parsed = signInEmailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) backToSignIn("InvalidEmail", redirectTo);
  let next: string;
  try {
    next = z
      .url()
      .parse(await signIn("nodemailer", { email: parsed.data.email, redirectTo, redirect: false }));
  } catch (error) {
    if (error instanceof AuthError) backToSignIn(error.type, redirectTo);
    throw error;
  }
  // Other failures, such as a mail server that is down, come back as an address with an error.
  const failure = new URL(next).searchParams.get("error");
  if (failure) backToSignIn(failure, redirectTo);
  // Not `next`: it is /api/auth/verify-request, and the browser would keep showing that address.
  redirect("/signin/check-email");
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: callbackUrlSchema.parse(formData.get("callbackUrl")) });
}
