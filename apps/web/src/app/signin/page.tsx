import type { Metadata } from "next";
import { AuthPage, type AuthPageProps } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Sign in · Nexa" };

export default function SignInPage({ searchParams }: AuthPageProps) {
  return <AuthPage searchParams={searchParams} />;
}
