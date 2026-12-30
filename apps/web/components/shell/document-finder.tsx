"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "../ui/cx";
import { FileIcon, SearchIcon } from "../ui/icons";
import { pillStatus, StatusPill } from "../ui/status-pill";
import { findDocuments } from "./find-documents";
import type { LibraryFolder } from "./use-live-library";

interface DocumentFinderProps {
  library: LibraryFolder[];
  onClose: () => void;
}

/** Jumps to a document by name. Rendered only while open, so it starts empty each time. */
export function DocumentFinder({ library, onClose }: DocumentFinderProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const found = findDocuments(library, query);
  // The list can get shorter while it is open.
  const selected = Math.min(active, found.length - 1);

  useEffect(() => {
    const element = dialog.current!;
    // The browser keeps focus inside, and gives it back afterwards.
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    list.current?.children[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  function onKeyDown(event: KeyboardEvent) {
    // Escape should close only this, and not clear the highlighted passage as well.
    if (event.key === "Escape") {
      event.preventDefault();
      event.nativeEvent.stopPropagation();
      return onClose();
    }
    if (found.length === 0) return;
    if (event.key === "ArrowDown") setActive((selected + 1) % found.length);
    else if (event.key === "ArrowUp") setActive((selected - 1 + found.length) % found.length);
    else if (event.key === "Enter" && !event.nativeEvent.isComposing)
      list.current?.children[selected]?.querySelector("a")?.click();
    else return;
    event.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Find a document"
      onKeyDown={onKeyDown}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="mx-auto mt-[12vh] w-[min(560px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-border bg-surface-alt text-text shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex items-center gap-3 border-b border-divider px-4 text-faint">
        <SearchIcon width={16} height={16} className="shrink-0" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          role="combobox"
          aria-label="Find a document"
          aria-expanded="true"
          aria-controls="found-documents"
          aria-activedescendant={found[selected] && `found-${found[selected].id}`}
          autoComplete="off"
          spellCheck={false}
          placeholder="Find a document by name or folder"
          className="h-[52px] w-full bg-transparent text-[15px] text-text outline-none placeholder:text-faint"
        />
      </div>
      <ul
        ref={list}
        id="found-documents"
        role="listbox"
        aria-label="Documents"
        className="max-h-[min(380px,50vh)] overflow-y-auto p-2 empty:hidden"
      >
        {found.map(({ id, name, folder, status }, index) => (
          <li
            key={id}
            id={`found-${id}`}
            role="option"
            aria-selected={index === selected}
            onMouseMove={() => setActive(index)}
          >
            <Link
              href={status === "ready" ? `/app/documents/${id}` : "/app/upload"}
              tabIndex={-1}
              onClick={onClose}
              className={cx(
                "flex h-11 items-center gap-3 rounded-[9px] px-3 text-[14px]",
                index === selected && "bg-selected",
              )}
            >
              <FileIcon className="shrink-0 text-faint" />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              {pillStatus[status] !== "ready" && <StatusPill status={pillStatus[status]} />}
              <span className="max-w-[40%] truncate text-[12px] text-faint">{folder}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p role="status" className="px-4 py-6 text-center text-[14px] text-muted empty:hidden">
        {found.length === 0 ? "No document has that name." : null}
      </p>
    </dialog>
  );
}
