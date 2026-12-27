import type { Metadata } from "next";
import { AuthPage, type AuthPageProps } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Create an account · Nexa" };

export default function SignUpPage({ searchParams }: AuthPageProps) {
  return <AuthPage searchParams={searchParams} isNew />;
}
