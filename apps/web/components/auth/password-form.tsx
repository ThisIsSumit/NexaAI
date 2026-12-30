"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/app/signin/actions";
import { EmailField, Message, PasswordField, SubmitButton } from "./fields";

interface PasswordFormProps {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  callbackUrl: string;
  isNew: boolean;
}

export function PasswordForm({ action, callbackUrl, isNew }: PasswordFormProps) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="mt-6">
      <Message role="alert">{state.error}</Message>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <EmailField value={state.email} />
      <PasswordField isNew={isNew} />
      {!isNew && (
        <p className="mt-2 text-right text-sm">
          <Link
            href={`/forgot?${new URLSearchParams({ callbackUrl }).toString()}`}
            className="text-muted underline underline-offset-4 hover:text-text"
          >
            Forgot password?
          </Link>
        </p>
      )}
      <SubmitButton pending={pending}>{isNew ? "Create account" : "Sign in"}</SubmitButton>
    </form>
  );
}
