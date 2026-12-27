import { callbackUrlSchema } from "@nexa/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signInWithGoogle, signInWithPassword, signUpWithPassword } from "@/app/signin/actions";
import { auth, isGoogleEnabled } from "@/auth";
import { Logo } from "@/components/logo";
import { PasswordForm } from "./password-form";

export interface AuthPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Problems with Google arrive in the address. The form shows its own. */
const googleErrors: Record<string, string> = {
  OAuthAccountNotLinked: "This email already has an account. Sign in with your password instead.",
};

/** The sign-in page, and the sign-up page when `isNew` is set. */
export async function AuthPage({
  searchParams,
  isNew = false,
}: AuthPageProps & { isNew?: boolean }) {
  const { error, callbackUrl: requested } = await searchParams;
  const callbackUrl = callbackUrlSchema.parse(requested);
  if ((await auth())?.user) redirect(callbackUrl);

  const message =
    typeof error === "string"
      ? (googleErrors[error] ?? "We couldn't sign you in. Please try again.")
      : null;
  const other = `${isNew ? "/signin" : "/signup"}?${new URLSearchParams({ callbackUrl }).toString()}`;

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface-alt p-8">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold tracking-tight">
          {isNew ? "Create your account" : "Sign in to Nexa"}
        </h1>

        {message && (
          <p role="alert" className="mt-6 rounded-xl border border-border bg-surface p-3 text-sm">
            {message}
          </p>
        )}

        <PasswordForm
          action={isNew ? signUpWithPassword : signInWithPassword}
          callbackUrl={callbackUrl}
          isNew={isNew}
        />

        {isGoogleEnabled() && (
          <form action={signInWithGoogle} className="mt-3">
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <button className="h-11 w-full cursor-pointer rounded-xl border border-border bg-surface font-semibold transition-opacity duration-150 hover:opacity-90">
              Continue with Google
            </button>
          </form>
        )}

        <p className="mt-6 text-sm text-muted">
          {isNew ? "Already have an account?" : "New to Nexa?"}{" "}
          <Link href={other} className="text-text underline underline-offset-4">
            {isNew ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </main>
  );
}
