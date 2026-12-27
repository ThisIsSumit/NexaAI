import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { auth } from "@/auth";
import { isAdmin, listFailedJobs } from "@/lib/failed-jobs";
import { retryJob } from "./actions";

export const metadata: Metadata = { title: "Failed jobs · Nexa" };

const time = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/** For the people in ADMIN_EMAILS whose address the operator confirmed. Everyone else gets the same answer as for a missing page. */
export default async function FailedJobsPage() {
  if (!isAdmin((await auth())?.user)) notFound();
  const { total, jobs } = await listFailedJobs();
  return (
    <>
      <header className="flex h-[61px] items-center border-b border-divider px-[18px]">
        <Link href="/app" aria-label="Nexa home" className="flex min-h-11 items-center">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto max-w-[860px] px-5 py-10 max-md:px-4 max-md:py-6">
        <h1 className="text-[26px]/8 font-bold tracking-[-0.02em]">Failed jobs</h1>
        <p className="mt-2 text-[15px] text-muted">
          {total === 0
            ? "Nothing has failed."
            : `${total} failed in the last 30 days${total > jobs.length ? `. These are the newest ${jobs.length}` : ""}.`}
        </p>
        {jobs.length > 0 && (
          <ul className="mt-6 divide-y divide-divider overflow-hidden rounded-2xl border border-divider bg-surface-alt">
            {jobs.map(({ id, reason, attempts, failedAt }) => (
              <li key={id} className="flex items-center gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px]/6 wrap-anywhere">{reason}</p>
                  <p className="mt-0.5 font-mono text-[12px]/5 wrap-anywhere text-faint">
                    {id} · {attempts} {attempts === 1 ? "attempt" : "attempts"}
                    {failedAt && ` · ${time.format(failedAt)} UTC`}
                  </p>
                </div>
                <form action={retryJob}>
                  <input type="hidden" name="id" value={id} />
                  <Button type="submit" variant="outline" size="sm" aria-label={`Retry ${id}`}>
                    Retry
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
