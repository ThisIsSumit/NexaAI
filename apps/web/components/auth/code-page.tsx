import Link from "next/link";
import { redirect } from "next/navigation";
import { getPending } from "@/lib/codes";
import { AuthCard } from "./auth-card";
import { CodeForm } from "./code-form";

/** The page after an email has been sent. Opened any other way, it leads back to the start. */
export async function CodePage({ purpose }: { purpose: "verify" | "reset" }) {
  const resetting = purpose === "reset";
  const back = resetting ? "/forgot" : "/signin";
  const pending = await getPending(purpose);
  if (!pending) redirect(back);
  return (
    <AuthCard title={resetting ? "Choose a new password" : "Check your email"}>
      <p className="mt-3 text-sm text-muted">
        {resetting ? "If this address has an account, we sent a code to" : "We sent a code to"}{" "}
        <span className="break-words text-text">{pending.email}</span>. It works for 10 minutes.
      </p>
      <CodeForm purpose={purpose} />
      <p className="mt-4 text-sm">
        <Link href={back} className="text-text underline underline-offset-4">
          {resetting ? "Use another email" : "Back to sign in"}
        </Link>
      </p>
    </AuthCard>
  );
}
