import Link from "next/link";
import { ChevronLeftIcon } from "../ui/icons";
import { DocumentStatusLine } from "./document-status";
import type { CurrentDocument } from "./top-bar";

const backStyles =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted active:bg-surface";

interface PhoneHeaderProps {
  current: CurrentDocument;
  /** Leaves the full page for the chat. Without it, the button leads to the library. */
  onBack?: () => void;
}

/** The top of the chat and the full page on phones. */
export function PhoneHeader({ current, onBack }: PhoneHeaderProps) {
  return (
    <header className="flex h-[79px] shrink-0 items-center gap-3 border-b border-divider pt-2 pr-4 pl-2 md:hidden">
      {onBack ? (
        <button type="button" aria-label="Back to chat" onClick={onBack} className={backStyles}>
          <ChevronLeftIcon />
        </button>
      ) : (
        <Link href="/app/library" aria-label="Back to library" className={backStyles}>
          <ChevronLeftIcon />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-sans text-[16px]/[21px] font-semibold tracking-[0.01em]">
          {current.name}
        </h1>
        <DocumentStatusLine
          status="ready"
          pageCount={current.pageCount}
          className="text-[12px]/[17px]"
        />
      </div>
    </header>
  );
}
