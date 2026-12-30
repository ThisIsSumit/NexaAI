import type { Metadata } from "next";
import { CodePage } from "@/components/auth/code-page";

export const metadata: Metadata = { title: "Check your email · Nexa" };

export default function VerifyPage() {
  return <CodePage purpose="verify" />;
}
