"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/signin/actions";

interface PasswordFormProps {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  callbackUrl: string;
  isNew: boolean;
}

const input =
  "h-11 w-full rounded-xl border border-border bg-background px-3 placeholder:text-muted/60";

/** Works without JavaScript too, except for showing the password. */
export function PasswordForm({ action, callbackUrl, isNew }: PasswordFormProps) {
  const [state, submit, pending] = useActionState(action, {});
  const [visible, setVisible] = useState(false);
  return (
    <form action={submit} className="mt-6">
      {state.error && (
        <p role="alert" className="mb-5 rounded-xl border border-border bg-surface p-3 text-sm">
          {state.error}
        </p>
      )}
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <label htmlFor="email" className="text-sm font-medium">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        defaultValue={state.email}
        autoComplete="email"
        placeholder="you@example.com"
        className={`mt-2 ${input}`}
      />
      <label htmlFor="password" className="mt-4 block text-sm font-medium">
        Password
      </label>
      <div className="relative mt-2">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={isNew ? 8 : undefined}
          maxLength={200}
          autoComplete={isNew ? "new-password" : "current-password"}
          aria-describedby={isNew ? "password-rule" : undefined}
          className={`pr-16 ${input}`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 cursor-pointer px-3 text-sm text-muted transition-colors duration-150 hover:text-text"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {isNew && (
        <p id="password-rule" className="mt-2 text-sm text-muted">
          At least 8 characters.
        </p>
      )}
      <button
        disabled={pending}
        className="mt-5 h-11 w-full cursor-pointer rounded-xl bg-text font-semibold text-background transition-opacity duration-150 hover:opacity-90 disabled:cursor-default disabled:opacity-60"
      >
        {isNew ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
