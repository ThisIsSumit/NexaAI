import Link from "next/link";
import { Button } from "../ui/button";

export interface ShellUser {
  name: string;
  email: string;
  /** A visitor of the public demo, who has no account. */
  demo?: boolean;
}

export function initials(name: string) {
  // Falls back to the part before the @ when the name is an email address.
  const words = name
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

interface AccountMenuProps {
  user: ShellUser;
  signOut: () => Promise<void>;
}

export function AccountMenu({ user, signOut }: AccountMenuProps) {
  return (
    <>
      <button
        type="button"
        popoverTarget="account-menu"
        aria-label={`Account: ${user.name}`}
        className="grid shrink-0 cursor-pointer place-items-center rounded-full max-md:size-11"
      >
        <span className="grid size-[34px] place-items-center rounded-full bg-raised text-[13px] font-semibold">
          {initials(user.name)}
        </span>
      </button>
      <div
        id="account-menu"
        popover="auto"
        className="fixed inset-auto top-14 right-4 m-0 w-60 rounded-xl border border-border bg-surface p-3 text-text"
      >
        {user.demo ? (
          <p className="px-2 pt-1 pb-3 text-[13px]/5 text-muted">
            This demo is read-only. Sign in to add your own files.
          </p>
        ) : (
          <p className="truncate px-2 pt-1 pb-3 text-[13px] text-muted">{user.email}</p>
        )}
        {user.demo ? (
          <Link
            href="/signin?callbackUrl=%2Fapp"
            className="flex h-8 w-full cursor-pointer items-center justify-center rounded-lg border border-border px-2.5 text-[13px] text-muted transition-colors duration-150 hover:bg-surface hover:text-text max-md:h-11"
          >
            Sign in
          </Link>
        ) : (
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm" className="w-full">
              Sign out
            </Button>
          </form>
        )}
      </div>
    </>
  );
}
