import { callbackUrlSchema } from "@nexa/shared";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, isGoogleEnabled } from "@/auth";
import { Logo } from "@/components/logo";
import { signInWithEmail, signInWithGoogle } from "./actions";

export const metadata: Metadata = { title: "Sign in · Nexa" };

const errorMessages: Record<string, string> = {
  InvalidEmail: "Enter a valid email address.",
  Verification: "That link has expired or was already used. Request a new one.",
  OAuthAccountNotLinked: "This email already has an account. Sign in with an email link instead.",
};

const button =
  "h-11 w-full cursor-pointer rounded-xl font-semibold transition-opacity duration-150 hover:opacity-90";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SignInPage({ searchParams }: Props) {
  const { error, callbackUrl: requested } = await searchParams;
  const callbackUrl = callbackUrlSchema.parse(requested);
  if ((await auth())?.user) redirect(callbackUrl);

  const message =
    typeof error === "string"
      ? (errorMessages[error] ?? "We couldn't sign you in. Please try again.")
      : null;

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface-alt p-8">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold tracking-tight">Sign in to Nexa</h1>
        <p className="mt-2 text-sm text-muted">We&apos;ll email you a link. No password needed.</p>

        {message && (
          <p role="alert" className="mt-6 rounded-xl border border-border bg-surface p-3 text-sm">
            {message}
          </p>
        )}

        <form action={signInWithEmail} className="mt-6">
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 placeholder:text-muted/60"
          />
          <button className={`mt-4 bg-text text-background ${button}`}>Email me a link</button>
        </form>

        {isGoogleEnabled() && (
          <form action={signInWithGoogle} className="mt-3">
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <button className={`border border-border bg-surface ${button}`}>
              Continue with Google
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
