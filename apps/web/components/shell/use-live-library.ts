"use client";

import { isFinished, type DocumentEvent, type DocumentStatus } from "@nexa/shared";
import { useState } from "react";
import { useDocumentEvents } from "../upload/use-document-events";

export interface LibraryDocument {
  id: string;
  name: string;
  status: DocumentStatus;
  /** Null for formats without pages, and until the file has been read. */
  pageCount: number | null;
}

export interface LibraryFolder {
  id: string;
  name: string;
  documents: LibraryDocument[];
}

/** Leaves connections free for the viewer and the chat. Browsers allow six per site. */
const MAX_STREAMS = 2;

/** The library, with the status of documents that are still being processed kept up to date. */
export function useLiveLibrary(library: LibraryFolder[]): LibraryFolder[] {
  const [live, setLive] = useState<Record<string, DocumentEvent>>({});
  const folders = library.map((folder) => ({
    ...folder,
    documents: folder.documents.map((document) => {
      const event = live[document.id];
      return event
        ? {
            ...document,
            status: event.status,
            pageCount: event.pageCount ?? document.pageCount,
          }
        : document;
    }),
  }));
  useDocumentEvents(
    folders
      .flatMap(({ documents }) => documents)
      .filter(({ status }) => !isFinished(status))
      .slice(0, MAX_STREAMS)
      .map(({ id }) => id),
    (id, event) => setLive((old) => ({ ...old, [id]: event })),
  );
  return folders;
}
