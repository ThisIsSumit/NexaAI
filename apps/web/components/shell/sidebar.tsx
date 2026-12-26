"use client";

import { isFinished, type DocumentStatus } from "@nexa/shared";
import Link from "next/link";
import { useState } from "react";
import { cx } from "../ui/cx";
import { IconButton } from "../ui/icon-button";
import { FileIcon, PlusIcon, SidebarIcon } from "../ui/icons";
import { pillStatus, StatusPill } from "../ui/status-pill";
import { Tooltip } from "../ui/tooltip";
import { useDocumentEvents } from "../upload/use-document-events";

export interface LibraryFolder {
  id: string;
  name: string;
  documents: { id: string; name: string; status: DocumentStatus }[];
}

/** Leaves connections free for the viewer and the chat. Browsers allow six per site. */
const MAX_STREAMS = 2;

interface SidebarProps {
  library: LibraryFolder[];
  currentId: string;
  inert: boolean;
}

export function Sidebar({ library, currentId, inert }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [live, setLive] = useState<Record<string, DocumentStatus>>({});
  const statusOf = ({ id, status }: LibraryFolder["documents"][number]) => live[id] ?? status;
  const processing = library
    .flatMap(({ documents }) => documents)
    .filter((document) => !isFinished(statusOf(document)));
  useDocumentEvents(
    processing.slice(0, MAX_STREAMS).map(({ id }) => id),
    (id, { status }) => setLive((old) => ({ ...old, [id]: status })),
  );

  // Text stays in the page when collapsed, so screen readers still get every file name.
  const fade = cx("transition-opacity duration-150", collapsed && "opacity-0");

  return (
    <aside
      id="library"
      aria-label="Library"
      inert={inert}
      className={cx(
        "shrink-0 overflow-x-hidden overflow-y-auto border-r border-divider transition-[width] duration-[280ms] ease-spring max-md:hidden",
        collapsed ? "w-16" : "w-[260px]",
      )}
    >
      <div className="relative flex h-[60px] items-center">
        <h2 className={cx("pl-4 font-mono text-[12px] tracking-[0.1em] text-faint", fade)}>
          LIBRARY
        </h2>
        <IconButton
          label={collapsed ? "Expand library" : "Collapse library"}
          icon={<SidebarIcon />}
          aria-controls="library"
          onClick={() => setCollapsed(!collapsed)}
          className="absolute top-3.5 right-4"
        />
      </div>

      <nav aria-label="Documents" className="px-2.5 whitespace-nowrap">
        {library.map((folder) => (
          <section key={folder.id} className="not-first:pt-0.5">
            <h3
              className={cx("mt-[11px] px-2 pb-0.5 font-sans text-[12px]/[18px] text-faint", fade)}
            >
              {folder.name}
            </h3>
            <ul>
              {folder.documents.map((document) => {
                const current = document.id === currentId;
                const status = pillStatus[statusOf(document)];
                return (
                  <li key={document.id}>
                    <Tooltip text={document.name} disabled={!collapsed} className="w-full">
                      <Link
                        href={status === "ready" ? `/app/documents/${document.id}` : "/app/upload"}
                        aria-current={current ? "page" : undefined}
                        className={cx(
                          "flex h-9 w-full items-center gap-[11px] overflow-hidden rounded-[9px] pr-2 text-left text-[14px] transition-[padding,background-color] duration-200",
                          collapsed ? "pl-3.5" : "pl-[9px]",
                          current ? "bg-selected" : "hover:bg-surface",
                        )}
                      >
                        <FileIcon
                          className={cx(
                            "shrink-0",
                            !current && "text-faint",
                            current && "text-accent-soft",
                          )}
                        />
                        <span className={cx("min-w-0 flex-1 truncate", fade)}>{document.name}</span>
                        {status !== "ready" && !collapsed && <StatusPill status={status} />}
                      </Link>
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <Tooltip text="Add documents" disabled={!collapsed} className="mt-[18px] w-full">
          <Link
            href="/app/upload"
            className="flex h-[42px] w-full items-center justify-center gap-1.5 overflow-hidden rounded-[10px] border border-dashed border-border text-[14px] text-muted transition-colors duration-150 hover:bg-surface hover:text-text"
          >
            <PlusIcon width={12} height={12} className="shrink-0" />
            <span className={cx(collapsed && "sr-only")}>Add documents</span>
          </Link>
        </Tooltip>
      </nav>
    </aside>
  );
}
