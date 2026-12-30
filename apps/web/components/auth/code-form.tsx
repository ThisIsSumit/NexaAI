"use client";

import { useActionState } from "react";
import { resendCode, resetPassword, verifyEmail } from "@/app/signin/actions";
import { CodeField, Message, PasswordField, SubmitButton } from "./fields";

/** Asks for the emailed code, and for a new password when resetting. */
export function CodeForm({ purpose }: { purpose: "verify" | "reset" }) {
  const resetting = purpose === "reset";
  const [state, submit, pending] = useActionState(resetting ? resetPassword : verifyEmail, {});
  const [resent, resend, resending] = useActionState(resendCode, {});
  return (
    <>
      <form action={submit} className="mt-6">
        <Message role="alert">{state.error}</Message>
        <CodeField value={state.code} />
        {resetting && <PasswordField label="New password" isNew />}
        <SubmitButton pending={pending}>
          {resetting ? "Save new password" : "Confirm email"}
        </SubmitButton>
      </form>
      <form action={resend} className="mt-6">
        <Message role="alert">{resent.error}</Message>
        <Message role="status">{resent.notice}</Message>
        <input type="hidden" name="purpose" value={purpose} />
        <p className="text-sm text-muted">
          Nothing there? Check your spam folder, or{" "}
          <button
            disabled={resending}
            className="cursor-pointer text-text underline underline-offset-4 disabled:cursor-default disabled:opacity-60"
          >
            send a new code
          </button>
          .
        </p>
      </form>
    </>
  );
}
