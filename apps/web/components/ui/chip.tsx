import type { ComponentProps } from "react";
import { cx } from "./cx";

/** A suggestion the user can pick, such as a follow-up question. */
export function Chip({ type = "button", className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={cx(
        "min-h-9 cursor-pointer rounded-[14px] border border-border px-3.5 py-1.5 text-left text-[13px] text-muted transition-colors duration-150 hover:bg-surface hover:text-text max-md:min-h-11 max-md:rounded-[22px]",
        className,
      )}
      {...props}
    />
  );
}
