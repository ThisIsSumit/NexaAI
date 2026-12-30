"use client";

import { useActionState } from "react";
import { forgotPassword } from "@/app/signin/actions";
import { EmailField, Message, SubmitButton } from "./fields";

export function ForgotForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, submit, pending] = useActionState(forgotPassword, {});
  return (
    <form action={submit} className="mt-6">
      <Message role="alert">{state.error}</Message>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <EmailField value={state.email} />
      <SubmitButton pending={pending}>Email me a code</SubmitButton>
    </form>
  );
}
