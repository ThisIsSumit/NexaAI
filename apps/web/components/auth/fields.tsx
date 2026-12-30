"use client";

import { useState, type ReactNode } from "react";

const input =
  "h-11 w-full rounded-xl border border-border bg-background px-3 placeholder:text-muted/60";

export function Message({ role, children }: { role: "alert" | "status"; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role={role} className="mb-5 rounded-xl border border-border bg-surface p-3 text-sm">
      {children}
    </p>
  );
}

export function EmailField({ value }: { value?: string }) {
  return (
    <>
      <label htmlFor="email" className="text-sm font-medium">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        defaultValue={value}
        autoComplete="email"
        placeholder="you@example.com"
        className={`mt-2 ${input}`}
      />
    </>
  );
}

export function CodeField({ value }: { value?: string }) {
  return (
    <>
      <label htmlFor="code" className="text-sm font-medium">
        6-digit code
      </label>
      <input
        id="code"
        name="code"
        required
        defaultValue={value}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={12}
        placeholder="123456"
        className={`mt-2 tracking-widest ${input}`}
      />
    </>
  );
}

/** Works without JavaScript too, except for showing the password. */
export function PasswordField({ label = "Password", isNew }: { label?: string; isNew: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <label htmlFor="password" className="mt-4 block text-sm font-medium">
        {label}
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
    </>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      disabled={pending}
      className="mt-5 h-11 w-full cursor-pointer rounded-xl bg-text font-semibold text-background transition-opacity duration-150 hover:opacity-90 disabled:cursor-default disabled:opacity-60"
    >
      {children}
    </button>
  );
}
