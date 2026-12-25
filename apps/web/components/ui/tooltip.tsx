"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./cx";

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
    const target = anchor.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = tip.current;
    const left = target.left + target.width / 2 - width / 2;
    const below = target.bottom + 6;
    const top = below + height > window.innerHeight ? target.top - height - 6 : below;
    tip.current.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
    tip.current.style.top = `${top}px`;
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
