import type { Metadata } from "next";
import { CodePage } from "@/components/auth/code-page";

export const metadata: Metadata = { title: "Choose a new password · Nexa" };

export default function ResetPage() {
  return <CodePage purpose="reset" />;
}
