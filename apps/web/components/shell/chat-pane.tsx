"use client";

import type { Ref } from "react";
import { LogoMark } from "../logo";
import { Button } from "../ui/button";
import { Chip } from "../ui/chip";
import { cx } from "../ui/cx";
import { IconButton } from "../ui/icon-button";
import { ArrowRightIcon, CloseIcon, CopyIcon } from "../ui/icons";
import { followUps } from "./sample-data";

function CitationMarker({ number, active = false }: { number: number; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={`Citation ${number}`}
      className={cx(
        "relative -top-px inline-grid h-[21px] w-[20px] cursor-pointer place-items-center rounded-[5px] align-middle font-mono text-[11px] font-semibold text-white",
        active ? "bg-accent" : "bg-cite",
      )}
    >
      {number}
    </button>
  );
}

interface ChatPaneProps {
  open: boolean;
  onClose: () => void;
  closeButtonRef: Ref<HTMLButtonElement>;
}

/** Docked at 1024 px and up, a slide-over from 768 px, and the whole view on phones. */
export function ChatPane({ open, onClose, closeButtonRef }: ChatPaneProps) {
  return (
    <aside
      id="chat"
      aria-label="Chat"
      onKeyDown={(event) => event.key === "Escape" && open && onClose()}
      className={cx(
        "flex w-full flex-col bg-background lg:w-[clamp(400px,27.78vw,440px)] lg:shrink-0 lg:border-l lg:border-divider",
        "md:max-lg:fixed md:max-lg:inset-y-0 md:max-lg:right-0 md:max-lg:z-20 md:max-lg:w-[420px] md:max-lg:border-l md:max-lg:border-border",
        "md:max-lg:duration-[250ms] md:max-lg:ease-out",
        // Visible at once when opening, so it can take focus. Hidden only after sliding out.
        open
          ? "md:max-lg:transition-[translate]"
          : "md:max-lg:invisible md:max-lg:translate-x-full md:max-lg:transition-[translate,visibility]",
      )}
    >
      <div className="flex justify-end p-3 pb-0 max-md:hidden lg:hidden">
        <IconButton
          ref={closeButtonRef}
          label="Close chat"
          icon={<CloseIcon />}
          variant="ghost"
          onClick={onClose}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <p className="ml-auto w-fit max-w-[331px] rounded-[14px] rounded-br-[4px] bg-bubble px-[15px] py-2.5 text-[14px]/[21.7px] tracking-[0.01em]">
          What&apos;s the notice period, and what happens to my deposit?
        </p>

        <div className="mt-4 flex gap-2.5">
          <LogoMark />
          <div className="min-w-0 flex-1">
            <p className="mt-0.5 text-[15px]/[25.5px] tracking-[0.01em]">
              Either party can end the lease with <strong>60 days&apos; written notice</strong>{" "}
              <CitationMarker number={1} active />. If you leave early, the landlord can keep{" "}
              <strong>one month&apos;s rent</strong> from the deposit <CitationMarker number={2} />.
            </p>
            <Button variant="outline" size="sm" className="mt-3">
              <CopyIcon width={14} height={14} />
              Copy
            </Button>
            <div className="mt-4 flex flex-col gap-2">
              {followUps.map((question) => (
                <Chip key={question}>{question}</Chip>
              ))}
            </div>
          </div>
        </div>
      </div>

      <form
        onSubmit={(event) => event.preventDefault()}
        className="mx-5 mb-5 flex h-[55px] items-center gap-2 rounded-[14px] border border-border bg-surface pr-2 pl-4 focus-within:border-accent-soft"
      >
        <input
          aria-label="Ask about this document"
          placeholder="Ask about this document…"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
        />
        <IconButton
          type="submit"
          label="Send"
          icon={<ArrowRightIcon />}
          variant="primary"
          className="size-[38px] rounded-[10px]"
        />
      </form>
    </aside>
  );
}
