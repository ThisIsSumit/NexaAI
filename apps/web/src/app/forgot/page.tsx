import { callbackUrlSchema } from "@nexa/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import type { AuthPageProps } from "@/components/auth/auth-page";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata: Metadata = { title: "Forgot password · Nexa" };

export default async function ForgotPage({ searchParams }: AuthPageProps) {
  const callbackUrl = callbackUrlSchema.parse((await searchParams).callbackUrl);
  return (
    <AuthCard title="Forgot your password?">
      <p className="mt-3 text-sm text-muted">
        Enter your email, and we&apos;ll send you a code to choose a new one.
      </p>
      <ForgotForm callbackUrl={callbackUrl} />
      <p className="mt-6 text-sm">
        <Link href="/signin" className="text-text underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
