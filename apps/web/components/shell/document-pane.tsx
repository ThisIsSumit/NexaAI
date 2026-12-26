"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { locationOf } from "../chat/citation-pill";
import type { Passage } from "../viewer/passage";
import { TextView } from "../viewer/text-view";
import { PageSkeleton } from "../viewer/viewer-error";

// pdf.js needs the browser, and is large, so it only loads for PDFs.
const PdfView = dynamic(() => import("../viewer/pdf-view"), {
  ssr: false,
  loading: () => (
    <div className="px-7">
      <PageSkeleton />
    </div>
  ),
});

interface DocumentPaneProps {
  id: string;
  name: string;
  /** The text of a DOCX, TXT or MD file. Null for a PDF, which is shown as it is. */
  text: string | null;
  passage: Passage | null;
  inert: boolean;
}

export function DocumentPane({ id, name, text, passage, inert }: DocumentPaneProps) {
  const [page, setPage] = useState(1);
  const cited = passage && locationOf(passage.citation);
  // The clause belongs to the passage, so it goes away when the reader moves to another page.
  const location = text !== null ? cited : passage?.citation.page === page ? cited : `p. ${page}`;

  return (
    <main inert={inert} className="flex min-w-0 flex-1 flex-col bg-canvas pt-[26px] max-md:hidden">
      <div className="px-7 pb-3">
        <div className="mx-auto flex max-w-[680px] justify-between gap-4 px-[22px] font-mono text-[12px]/5">
          <h1 className="truncate font-mono text-faint">{name}</h1>
          <p className="shrink-0 text-accent-pale">{location}</p>
        </div>
      </div>
      <p role="status" className="sr-only">
        {passage && `Showing source ${passage.citation.n}. ${cited}`}
      </p>
      {text === null ? (
        <PdfView url={`/api/documents/${id}/file`} passage={passage} onPage={setPage} />
      ) : (
        <TextView text={text} passage={passage} />
      )}
    </main>
  );
}
