import type { Ref } from "react";
import { LogoMark } from "../logo";
import { IconButton } from "../ui/icon-button";
import { ChatIcon, SearchIcon } from "../ui/icons";
import { AccountMenu, type ShellUser } from "./account-menu";

export interface CurrentDocument {
  id: string;
  name: string;
  folder: string;
  /** Null for formats without pages. */
  pageCount: number | null;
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
    <header className="flex h-[61px] shrink-0 items-center gap-4 border-b border-divider px-[18px] max-md:hidden">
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

      <AccountMenu user={user} signOut={signOut} />
    </header>
  );
}
