"use client";

import { passageContextSchema, type Citation, type PassageContext } from "@nexa/shared";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { locationOf } from "../chat/citation-pill";
import { CloseIcon } from "../ui/icons";
import { prefersReducedMotion } from "./glide";

/** Letting go after this many px, or while moving down this fast (px per ms), closes the sheet. */
const CLOSE_DISTANCE = 90;
const CLOSE_SPEED = 0.5;
/** Smaller movements are taps. */
const DRAG_START = 6;

/** The sentences around the passage. Null while loading, and empty when they cannot be read. */
function usePassageContext({ documentId, page, charStart, charEnd }: Citation) {
  const [context, setContext] = useState<PassageContext | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ start: String(charStart), end: String(charEnd) });
    if (page !== null) query.set("page", String(page));
    fetch(`/api/documents/${documentId}/context?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Status ${response.status}`);
        setContext(passageContextSchema.parse(await response.json()));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        // The passage itself is already here, so the sheet still does its job.
        console.error("Could not load the lines around the passage:", error);
        setContext({ before: "", after: "" });
      });
    return () => controller.abort();
  }, [documentId, page, charStart, charEnd]);
  return context;
}

function Neighbour({ text }: { text: string | undefined }) {
  if (text === undefined)
    return (
      <div aria-hidden="true" className="space-y-3 py-1.5">
        <div className="h-3 rounded-full bg-paper-line/60" />
        <div className="h-3 w-2/5 rounded-full bg-paper-line/60" />
      </div>
    );
  return text && <p>{text}</p>;
}

interface SourceSheetProps {
  documentName: string;
  citation: Citation;
  onClose: () => void;
  onOpenPage: () => void;
}

/** Shows a citation's passage on phones. Android's back gesture closes it, like any dialog. */
export function SourceSheet({ documentName, citation, onClose, onOpenPage }: SourceSheetProps) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const drag = useRef<{ from: number; moved: number; at: number; speed: number } | null>(null);
  const context = usePassageContext(citation);
  const location = locationOf(citation);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Started here because a CSS animation on a panel inside an opening dialog runs without moving it.
    if (!prefersReducedMotion())
      panel.current!.animate(
        { translate: ["0 100%", "0 0"] },
        { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    return () => element.close();
  }, []);

  useEffect(() => {
    const element = body.current!;
    // Text that fits can be swiped like the rest of the sheet. Longer text has to scroll.
    const observer = new ResizeObserver(() => {
      element.style.touchAction = element.scrollHeight > element.clientHeight ? "pan-y" : "none";
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [context]);

  function dismiss(then?: () => void) {
    if (closing.current) return;
    closing.current = true;
    const finish = () => {
      // Closing first gives focus back to the citation.
      dialog.current?.close();
      onClose();
      then?.();
    };
    if (prefersReducedMotion()) return finish();
    const timing = { duration: 220, easing: "ease-in", fill: "forwards" } as const;
    backdrop.current!.animate({ opacity: 0 }, timing);
    // Starts from wherever the finger left it.
    panel.current!.animate({ translate: "0 100%" }, timing).finished.then(finish, () => {});
  }

  function moveTo(y: number) {
    panel.current!.style.translate = y ? `0 ${y}px` : "";
    backdrop.current!.style.opacity = y ? String(1 - y / panel.current!.offsetHeight) : "";
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const target = event.target as Element;
    if (!event.isPrimary || closing.current || target.closest("button")) return;
    // With a mouse, dragging over the text selects it.
    if (event.pointerType === "mouse" && body.current!.contains(target)) return;
    drag.current = { from: event.clientY, moved: 0, at: event.timeStamp, speed: 0 };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state) return;
    const moved = Math.max(0, event.clientY - state.from);
    if (state.moved === 0 && moved < DRAG_START) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    state.speed = (moved - state.moved) / Math.max(1, event.timeStamp - state.at);
    state.moved = moved;
    state.at = event.timeStamp;
    moveTo(moved);
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    drag.current = null;
    if (!state?.moved) return;
    const flicked = state.speed > CLOSE_SPEED && event.timeStamp - state.at < 100;
    if (event.type === "pointerup" && (state.moved > CLOSE_DISTANCE || flicked)) return dismiss();
    moveTo(0);
    if (!prefersReducedMotion())
      panel.current!.animate(
        { translate: [`0 ${state.moved}px`, "0 0"] },
        { duration: 200, easing: "ease-out" },
      );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      // The browser may close it without asking. Reopening it at once also gets here.
      onClose={(event) => !event.currentTarget.open && onClose()}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent backdrop:bg-transparent"
    >
      <div
        ref={backdrop}
        data-backdrop
        onClick={() => dismiss()}
        className="absolute inset-0 animate-fade bg-[rgb(4_6_14/0.61)]"
      />
      <div
        ref={panel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-[560px] flex-col rounded-t-[24px] bg-paper text-ink"
      >
        <div className="shrink-0 touch-none px-[22px] pt-3">
          <div aria-hidden="true" className="mx-auto h-[5px] w-10 rounded-full bg-paper-line" />
          <div className="mt-[15px] flex items-center justify-between gap-2">
            <h2
              id={title}
              className="min-w-0 truncate font-mono text-[12px] font-semibold tracking-[-0.02em] text-accent-deep"
            >
              {documentName}
              {location && ` · ${location}`}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => dismiss()}
              className="-mr-3 grid size-11 shrink-0 cursor-pointer place-items-center text-ink-soft"
            >
              <CloseIcon width={17} height={17} />
            </button>
          </div>
        </div>
        <div
          ref={body}
          className="min-h-0 flex-1 space-y-[11px] overflow-y-auto overscroll-contain px-[22px] pt-3.5 text-[14px]/6 wrap-anywhere text-ink-muted"
        >
          <Neighbour text={context?.before} />
          <p className="relative isolate rounded-md px-2 py-1 text-[15px]/[25px] tracking-[0.01em] text-ink">
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 origin-left animate-stroke rounded-md bg-highlight [animation-delay:200ms]"
            />
            {citation.quote}
          </p>
          <Neighbour text={context?.after} />
        </div>
        <div className="shrink-0 touch-none px-[22px] pt-5 pb-[30px]">
          <button
            type="button"
            onClick={() => dismiss(onOpenPage)}
            className="h-[46px] w-full cursor-pointer rounded-[11px] bg-ink text-[15px] font-semibold text-white active:bg-ink-soft"
          >
            Open full page
          </button>
        </div>
      </div>
    </dialog>
  );
}
