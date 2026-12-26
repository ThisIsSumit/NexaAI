"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { locationOf } from "../chat/citation-pill";
import { cx } from "../ui/cx";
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
  /** Null until it is known. */
  phone: boolean | null;
  /** Phones show either the chat or the document. */
  fullPage: boolean;
}

export function DocumentPane({
  id,
  name,
  text,
  passage,
  inert,
  phone,
  fullPage,
}: DocumentPaneProps) {
  const [page, setPage] = useState(1);
  const cited = passage && locationOf(passage.citation);
  // The clause belongs to the passage, so it goes away when the reader moves to another page.
  const location = text !== null ? cited : passage?.citation.page === page ? cited : `p. ${page}`;

  // Phones load the document only when it is opened, which saves mobile data.
  const needed = phone === false || fullPage;

  return (
    <main
      inert={inert}
      className={cx(
        "flex min-w-0 flex-1 flex-col bg-canvas pt-[26px] max-md:pt-3",
        !fullPage && "max-md:hidden",
      )}
    >
      <div className="px-7 pb-3 max-md:px-3">
        <div className="mx-auto flex max-w-[680px] justify-between gap-4 px-[22px] font-mono text-[12px]/5 max-md:px-1">
          <h1 className="truncate font-mono text-faint max-md:hidden">{name}</h1>
          <p className="shrink-0 text-accent-pale max-md:ml-auto">{location}</p>
        </div>
      </div>
      <p role="status" className="sr-only">
        {passage && `Showing source ${passage.citation.n}. ${cited}`}
      </p>
      {text !== null ? (
        (needed || phone === null) && <TextView text={text} passage={passage} />
      ) : needed ? (
        <PdfView url={`/api/documents/${id}/file`} passage={passage} onPage={setPage} />
      ) : (
        <div className="px-7">
          <PageSkeleton />
        </div>
      )}
    </main>
  );
}
