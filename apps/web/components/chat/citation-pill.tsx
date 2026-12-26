"use client";

import type { Citation } from "@nexa/shared";
import { useId, useRef } from "react";
import { cx } from "../ui/cx";
import { placeNear } from "../ui/place-near";

/** "p. 4 · §7.2", or only the parts that are known. */
export const locationOf = ({ page, section }: Pick<Citation, "page" | "section">) =>
  [page !== null && `p. ${page}`, section && `§${section}`].filter(Boolean).join(" · ");

interface CitationPillProps {
  citation: Citation;
  /** All pills are violet until one is chosen. Then the others step back. */
  tone: "plain" | "chosen" | "dimmed";
  onChoose: () => void;
}

export function CitationPill({ citation, tone, onChoose }: CitationPillProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const location = locationOf(citation);

  function show() {
    if (!button.current || !card.current) return;
    card.current.showPopover();
    placeNear(button.current, card.current);
  }
  const hide = () => card.current?.hidePopover();

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={`Show source ${citation.n}`}
        aria-describedby={id}
        aria-pressed={tone === "chosen"}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onKeyDown={(event) => event.key === "Escape" && hide()}
        onClick={() => {
          onChoose();
          show();
        }}
        className={cx(
          "relative -top-px mx-px inline-grid h-[21px] min-w-[20px] cursor-pointer place-items-center rounded-[5px] px-1 align-middle font-mono text-[11px] font-semibold text-white transition-colors duration-150 hover:bg-accent",
          tone === "dimmed" ? "bg-cite" : "bg-accent",
        )}
      >
        {citation.n}
      </button>
      <span
        ref={card}
        id={id}
        role="tooltip"
        popover="manual"
        className="pointer-events-none fixed inset-auto m-0 w-[300px] max-w-[calc(100vw-16px)] animate-pop-in rounded-xl border border-border bg-surface p-3.5 text-left text-text shadow-[0_16px_40px_rgb(0_0_0/0.45)]"
      >
        <span className="line-clamp-6 text-[13px]/5 font-normal">{citation.quote}</span>
        {location && (
          <span className="mt-2 block font-mono text-[11px] text-accent-pale">{location}</span>
        )}
      </span>
    </>
  );
}
