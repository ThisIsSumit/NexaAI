"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { glide } from "./glide";
import { RESTING_PLACE, strokeStyle, type Passage } from "./passage";
import { overlap, toBlocks } from "./text-blocks";

/** Shows DOCX, TXT and MD files as the text that was read from them. */
export function TextView({ text, passage }: { text: string; passage: Passage | null }) {
  const scroller = useRef<HTMLDivElement>(null);
  const blocks = useMemo(() => toBlocks(text), [text]);
  const [arrived, setArrived] = useState(-1);

  useEffect(() => {
    if (!passage) return;
    const { charStart, charEnd } = passage.citation;
    const element = scroller.current!;
    const block = blocks.find((item) => overlap(item, charStart, charEnd));
    const node = block && element.querySelector(`[data-start="${block.start}"]`)?.firstChild;
    if (!node) return;
    let cancelled = false;
    // Measures the first quoted word, because one paragraph can be longer than the screen.
    const range = document.createRange();
    range.setStart(node, Math.max(0, charStart - block.start));
    range.collapse(true);
    const target = () =>
      element.scrollTop +
      range.getBoundingClientRect().top -
      element.getBoundingClientRect().top -
      element.clientHeight * RESTING_PLACE;
    void glide(element, target()).then(() => {
      if (cancelled) return;
      // Blocks off screen only have estimated heights until they come into view.
      const missed = target() - element.scrollTop;
      if (Math.abs(missed) > 4) element.scrollTop += missed;
      setArrived(passage.jump);
    });
    return () => {
      cancelled = true;
    };
  }, [passage, blocks]);

  const shown = passage && passage.jump === arrived ? passage.citation : null;
  const marked = shown
    ? blocks.filter((block) => overlap(block, shown.charStart, shown.charEnd))
    : [];

  return (
    <div
      ref={scroller}
      tabIndex={0}
      role="region"
      aria-label="Text"
      className="min-h-0 flex-1 overflow-y-auto px-7 pb-7 outline-offset-[-2px] max-md:px-3"
    >
      <article className="mx-auto max-w-[680px] rounded-[10px] bg-paper px-14 pt-[52px] pb-[42px] text-[15px]/[26px] tracking-[0.01em] wrap-anywhere whitespace-pre-wrap text-ink-soft shadow-[0_24px_60px_rgb(0_0_0/0.35)] max-md:px-5 max-md:pt-6 max-md:pb-6">
        {blocks.map((block) => {
          const part = shown && overlap(block, shown.charStart, shown.charEnd);
          return (
            <p
              key={block.start}
              data-start={block.start}
              className="mb-3.5 [contain-intrinsic-size:auto_52px] [content-visibility:auto] last:mb-0"
            >
              {part ? (
                <>
                  {block.text.slice(0, part.from)}
                  <mark
                    data-highlight
                    style={strokeStyle(marked.indexOf(block), marked.length)}
                    className="animate-marker rounded-[4px] bg-transparent marker text-ink"
                  >
                    {block.text.slice(part.from, part.to)}
                  </mark>
                  {block.text.slice(part.to)}
                </>
              ) : (
                block.text
              )}
            </p>
          );
        })}
      </article>
    </div>
  );
}
