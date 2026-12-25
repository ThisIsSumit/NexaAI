import type { Ref } from "react";
import { LogoMark } from "../logo";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { ChatIcon, SearchIcon } from "../ui/icons";

export interface CurrentDocument {
  id: string;
  name: string;
  folder: string;
}

export interface ShellUser {
  name: string;
  email: string;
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

interface TopBarProps {
  current: CurrentDocument;
  user: ShellUser;
  signOut: () => Promise<void>;
  onOpenChat: () => void;
  chatButtonRef: Ref<HTMLButtonElement>;
}

export function TopBar({ current, user, signOut, onOpenChat, chatButtonRef }: TopBarProps) {
  return (
    <header className="flex h-[61px] shrink-0 items-center gap-4 border-b border-divider px-[18px]">
      <LogoMark />
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex text-[14px] whitespace-nowrap">
          <li className="text-faint max-md:hidden">
            {current.folder}
            <span aria-hidden="true" className="px-1.5">
              /
            </span>
          </li>
          <li aria-current="page" className="truncate">
            {current.name}
          </li>
        </ol>
      </nav>

      <button
        type="button"
        className="flex h-[39px] w-[266px] cursor-pointer items-center gap-3 rounded-[10px] border border-border bg-surface px-3.5 pb-0.5 text-[14px] text-faint transition-colors duration-150 hover:text-text max-md:hidden"
      >
        <SearchIcon width={14} height={14} />
        Search or jump to…
        <kbd className="ml-auto rounded-md border border-border px-[7px] py-0.5 font-mono text-[11px]">
          ⌘K
        </kbd>
      </button>

      <div className="max-md:hidden lg:hidden">
        <IconButton
          ref={chatButtonRef}
          label="Open chat"
          icon={<ChatIcon />}
          onClick={onOpenChat}
        />
      </div>

      <button
        type="button"
        popoverTarget="account-menu"
        aria-label={`Account: ${user.name}`}
        className="grid size-[34px] shrink-0 cursor-pointer place-items-center rounded-full bg-raised text-[13px] font-semibold"
      >
        {initials(user.name)}
      </button>
      <div
        id="account-menu"
        popover="auto"
        className="fixed inset-auto top-14 right-4 m-0 w-60 rounded-xl border border-border bg-surface p-3 text-text"
      >
        <p className="truncate px-2 pt-1 pb-3 text-[13px] text-muted">{user.email}</p>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="sm" className="w-full">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
