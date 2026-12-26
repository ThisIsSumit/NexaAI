"use client";

import Link from "next/link";
import { Logo } from "../logo";
import { FileIcon, PlusIcon } from "../ui/icons";
import { AccountMenu, type ShellUser } from "./account-menu";
import { DocumentStatusLine } from "./document-status";
import { useLiveLibrary, type LibraryFolder } from "./use-live-library";

interface LibraryScreenProps {
  user: ShellUser;
  signOut: () => Promise<void>;
  library: LibraryFolder[];
}

/** The first step on phones. Wider screens show the same list beside the document. */
export function LibraryScreen({ user, signOut, library }: LibraryScreenProps) {
  const folders = useLiveLibrary(library).filter(({ documents }) => documents.length > 0);
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-[61px] shrink-0 items-center justify-between border-b border-divider pr-3 pl-[18px]">
        <Logo />
        <AccountMenu user={user} signOut={signOut} />
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[680px] px-[18px] pt-6 pb-8">
          <h1 className="text-[26px]/8 font-bold tracking-[-0.02em]">Library</h1>
          {folders.map((folder) => (
            <section key={folder.id} aria-label={folder.name} className="mt-6">
              <h2 className="px-1 font-sans text-[13px]/5 text-faint">{folder.name}</h2>
              <ul className="mt-2 divide-y divide-divider overflow-hidden rounded-2xl border border-divider bg-surface-alt">
                {folder.documents.map(({ id, name, status, pageCount }) => (
                  <li key={id}>
                    <Link
                      href={status === "ready" ? `/app/documents/${id}` : "/app/upload"}
                      className="flex min-h-[66px] items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:bg-surface active:bg-selected"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-tile text-accent-pale">
                        <FileIcon />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]/5 font-medium">{name}</span>
                        <DocumentStatusLine
                          status={status}
                          pageCount={pageCount}
                          className="mt-0.5 text-[12px]/[17px]"
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Link
            href="/app/upload"
            className="mt-6 flex h-[52px] items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-[15px] text-muted transition-colors duration-150 hover:bg-surface hover:text-text"
          >
            <PlusIcon width={13} height={13} />
            Add documents
          </Link>
        </div>
      </main>
    </div>
  );
}
