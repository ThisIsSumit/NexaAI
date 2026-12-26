"use client";

import { locate, readPageText, type Citation, type Rect } from "@nexa/shared";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Document, Page, pdfjs, type DocumentProps } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { cx } from "../ui/cx";
import { glide } from "./glide";
import { keepPlace, layOut, visiblePages, type PageLayout, type PageSize } from "./layout";
import { RESTING_PLACE, strokeStyle, type Passage } from "./passage";
import { PageSkeleton, ViewerError } from "./viewer-error";

const ASSETS = `/pdfjs/${pdfjs.version}`;
pdfjs.GlobalWorkerOptions.workerSrc = `${ASSETS}/pdf.worker.min.mjs`;
// Outside the component, because a new object would reload the file.
const options = {
  cMapUrl: `${ASSETS}/cmaps/`,
  iccUrl: `${ASSETS}/iccs/`,
  standardFontDataUrl: `${ASSETS}/standard_fonts/`,
  wasmUrl: `${ASSETS}/wasm/`,
};

const MAX_WIDTH = 680;

type Pdf = Parameters<NonNullable<DocumentProps["onLoadSuccess"]>>[0];

async function sizeOf(pdf: Pdf, number: number): Promise<PageSize> {
  const { width, height } = (await pdf.getPage(number)).getViewport({ scale: 1 });
  return { width, height };
}

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Finds the quoted words in the page itself, or falls back to the boxes saved with the chunk. */
async function findRects(pdf: Pdf, { page, charStart, charEnd, quote, bbox }: Citation) {
  const number = page ?? 1;
  const file = await pdf.getPage(number);
  const { items } = await file.getTextContent();
  const { text, spans } = readPageText(items, file.getViewport({ scale: 1 }));
  if (squash(text.slice(charStart, charEnd)) === squash(quote)) {
    const rects = locate(spans, charStart, charEnd);
    if (rects.length > 0) return rects;
  }
  return (bbox ?? []).filter((rect) => rect.page === number);
}

function Highlight({ rects, animate }: { rects: Rect[]; animate: boolean }) {
  return (
    // Blended as one layer, so lines that touch do not leave a darker band where they overlap.
    <div className="pointer-events-none absolute inset-0 mix-blend-multiply">
      {rects.map(({ x, y, width, height }, index) => (
        <span
          key={index}
          data-highlight
          style={{
            left: `calc(${x * 100}% - 4px)`,
            top: `calc(${y * 100}% - 3px)`,
            width: `calc(${width * 100}% + 8px)`,
            height: `calc(${height * 100}% + 6px)`,
            ...(animate && strokeStyle(index, rects.length)),
          }}
          className={cx("absolute rounded-[4px] marker", animate && "animate-marker")}
        />
      ))}
    </div>
  );
}

interface PageCardProps {
  number: number;
  top: number;
  width: number;
  height: number;
  rects: Rect[] | null;
  animate: boolean;
}

function PageCard({ number, top, width, height, rects, animate }: PageCardProps) {
  const [drawn, setDrawn] = useState(false);
  return (
    <section
      aria-label={`Page ${number}`}
      style={{ top, width, height }}
      className="absolute left-1/2 isolate -translate-x-1/2 overflow-hidden rounded-[10px] bg-white shadow-[0_24px_60px_rgb(0_0_0/0.35)]"
    >
      {/* react-pdf suspends while it loads. Without a boundary here, React would hide the whole
          viewer meanwhile, and lose the scroll position. */}
      <Suspense fallback={null}>
        <Page
          pageNumber={number}
          width={width}
          loading={null}
          error={<p className="p-14 text-ink-soft">This page can&apos;t be shown.</p>}
          renderAnnotationLayer={false}
          onRenderSuccess={() => setDrawn(true)}
        />
      </Suspense>
      {/* Waits for the page, so the stroke is never drawn over a blank sheet. */}
      {drawn && rects && <Highlight rects={rects} animate={animate} />}
    </section>
  );
}

interface PdfViewProps {
  url: string;
  passage: Passage | null;
  onPage: (page: number) => void;
}

export default function PdfView({ url, passage, onPage }: PdfViewProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [width, setWidth] = useState(0);
  const [layout, setLayout] = useState<PageLayout | null>(null);
  const [view, setView] = useState({ first: 0, last: 0, current: 0 });
  const [found, setFound] = useState<{ jump: number; page: number; rects: Rect[] } | null>(null);
  const [strokeDone, setStrokeDone] = useState(-1);

  const layoutRef = useRef<PageLayout | null>(null);
  /** Kept here because the browser clamps the real value as soon as the pages get shorter. */
  const lastTop = useRef(0);

  useEffect(() => {
    const element = scroller.current!;
    const observer = new ResizeObserver(() => {
      const { paddingLeft, paddingRight } = getComputedStyle(element);
      const room = element.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      setWidth(Math.max(0, Math.floor(Math.min(MAX_WIDTH, room))));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function onLoad(loaded: Pdf) {
    setPdf(loaded);
    void (async () => {
      // Most files have pages of one size, so the first page is a good guess for all of them.
      const first = await sizeOf(loaded, 1);
      const guess = new Array<PageSize>(loaded.numPages).fill(first);
      setSizes(guess);
      const all = await Promise.all(guess.map((_, index) => sizeOf(loaded, index + 1)));
      if (all.some((size) => size.width !== first.width || size.height !== first.height))
        setSizes(all);
    })().catch((error: unknown) => console.error("Could not measure the pages:", error));
  }

  function updateView(next: PageLayout) {
    const { scrollTop, clientHeight } = scroller.current!;
    lastTop.current = scrollTop;
    const seen = visiblePages(next, scrollTop, clientHeight);
    setView((old) =>
      old.first === seen.first && old.last === seen.last && old.current === seen.current
        ? old
        : seen,
    );
  }

  useLayoutEffect(() => {
    if (sizes.length === 0 || width === 0) return;
    setLayout(layOut(sizes, width));
  }, [sizes, width]);

  // Runs once the new heights are on the page, so the scroll position can be set.
  useLayoutEffect(() => {
    if (!layout) return;
    const element = scroller.current!;
    if (layoutRef.current && lastTop.current > 0) {
      const line = element.clientHeight * RESTING_PLACE;
      element.scrollTop = keepPlace(layoutRef.current, layout, lastTop.current + line) - line;
    }
    layoutRef.current = layout;
    updateView(layout);
  }, [layout]);

  useEffect(() => onPage(view.current + 1), [view, onPage]);

  const ready = layout !== null;
  useEffect(() => {
    if (!passage || !pdf || !ready) return;
    const { citation, jump } = passage;
    const page = citation.page ?? 1;
    if (page > pdf.numPages) return;
    let cancelled = false;
    void (async () => {
      const rects = await findRects(pdf, citation).catch((error: unknown) => {
        console.error("Could not find the passage on its page:", error);
        return [];
      });
      if (cancelled) return;
      const { tops, heights } = layoutRef.current!;
      const passageTop = tops[page - 1]! + (rects[0]?.y ?? 0) * heights[page - 1]!;
      const element = scroller.current!;
      await glide(element, passageTop - element.clientHeight * RESTING_PLACE);
      if (!cancelled) setFound({ jump, page, rects });
    })();
    return () => {
      cancelled = true;
    };
  }, [passage, pdf, ready]);

  const highlight = found && found.jump === passage?.jump ? found : null;
  const pages = layout ? layout.tops.map((_, i) => i).slice(view.first, view.last + 1) : [];

  return (
    <div
      ref={scroller}
      tabIndex={0}
      role="region"
      aria-label="Pages"
      onScroll={() => layoutRef.current && updateView(layoutRef.current)}
      onAnimationEnd={(event) => {
        // A page that is scrolled away and back shows its highlight without a second stroke.
        const strokes = event.currentTarget.querySelectorAll("[data-highlight]");
        if (highlight && event.target === strokes[strokes.length - 1])
          setStrokeDone(highlight.jump);
      }}
      className="min-h-0 flex-1 overflow-y-auto px-7 pb-7 outline-offset-[-2px] max-md:px-3"
    >
      <Suspense fallback={<PageSkeleton />}>
        <Document
          file={url}
          options={options}
          onLoadSuccess={onLoad}
          loading={<PageSkeleton />}
          error={<ViewerError />}
        >
          {layout ? (
            <div className="relative" style={{ height: layout.total }}>
              {pages.map((index) => (
                <PageCard
                  key={index}
                  number={index + 1}
                  top={layout.tops[index]!}
                  width={layout.width}
                  height={layout.heights[index]!}
                  rects={highlight?.page === index + 1 ? highlight.rects : null}
                  animate={highlight?.jump !== strokeDone}
                />
              ))}
            </div>
          ) : (
            <PageSkeleton />
          )}
        </Document>
      </Suspense>
    </div>
  );
}
