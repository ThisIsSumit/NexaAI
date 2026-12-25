import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Check your email · Nexa" };

export default function CheckEmailPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface-alt p-8">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm text-muted">
          We sent you a sign-in link. It works once and expires in 24 hours.
        </p>
        <Link href="/signin" className="mt-6 inline-block text-sm underline underline-offset-4">
          Use a different email
        </Link>
      </div>
    </main>
  );
}
