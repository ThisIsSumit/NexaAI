"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import { placeNear } from "./place-near";

interface TooltipProps {
  /** Repeats the control's accessible name, so it is hidden from screen readers. */
  text: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

/** Shows on hover and keyboard focus. Uses the top layer, so scrolling panes cannot clip it. */
export function Tooltip({ text, disabled = false, className, children }: TooltipProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);

  function show() {
    if (disabled || !anchor.current || !tip.current) return;
    tip.current.showPopover();
    placeNear(anchor.current, tip.current);
  }

  const hide = () => tip.current?.hidePopover();

  useEffect(() => {
    if (disabled) tip.current?.hidePopover();
  }, [disabled]);

  return (
    <span
      ref={anchor}
      className={cx("inline-flex", className)}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={(event) => event.target.matches(":focus-visible") && show()}
      onBlur={hide}
      onClick={hide}
      onKeyDown={(event) => event.key === "Escape" && hide()}
    >
      {children}
      <span
        ref={tip}
        popover="manual"
        aria-hidden="true"
        className="pointer-events-none fixed inset-auto m-0 rounded-md border border-border bg-surface px-2 py-1 text-xs whitespace-nowrap text-text"
      >
        {text}
      </span>
    </span>
  );
}
