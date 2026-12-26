"use client";

import { useEffect, useRef, useState } from "react";
import { IconButton } from "../ui/icon-button";
import { isPhone } from "../ui/use-phone";
import { ArrowRightIcon, StopIcon } from "../ui/icons";

interface ComposerProps {
  busy: boolean;
  onSend: (question: string) => void;
  onStop: () => void;
}

export function Composer({ busy, onSend, onStop }: ComposerProps) {
  const [text, setText] = useState("");

  const input = useRef<HTMLTextAreaElement>(null);
  const returnFocus = useRef(false);

  // Disabling the field drops keyboard focus, so it goes back once the answer is there.
  useEffect(() => {
    if (busy || !returnFocus.current) return;
    returnFocus.current = false;
    // On phones the keyboard would come up and cover the answer.
    if (document.activeElement === document.body && !isPhone()) input.current?.focus();
  }, [busy]);

  function submit() {
    const question = text.trim();
    if (!question || busy) return;
    returnFocus.current = true;
    setText("");
    onSend(question);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mx-5 mb-5 flex min-h-[55px] shrink-0 items-end gap-2 rounded-[14px] border border-border bg-surface py-[7.5px] pr-2 pl-4 focus-within:border-accent-soft max-md:mx-3 max-md:mb-3 max-md:min-h-[60px]"
    >
      <textarea
        ref={input}
        rows={1}
        value={text}
        maxLength={2_000}
        enterKeyHint="send"
        disabled={busy}
        aria-label="Ask about this document"
        placeholder="Ask about this document…"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // While an input method is composing, Enter picks a word.
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          submit();
        }}
        className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent py-2 text-[15px]/[22px] outline-none placeholder:text-faint disabled:cursor-not-allowed max-md:py-[11px] max-md:text-[16px]/[22px]"
      />
      {busy ? (
        <IconButton
          key="stop"
          label="Stop"
          icon={<StopIcon />}
          variant="primary"
          onClick={onStop}
          className="size-[38px] rounded-[10px] max-md:size-11"
        />
      ) : (
        <IconButton
          key="send"
          type="submit"
          label="Send"
          icon={<ArrowRightIcon />}
          variant="primary"
          className="size-[38px] rounded-[10px] max-md:size-11"
        />
      )}
    </form>
  );
}
