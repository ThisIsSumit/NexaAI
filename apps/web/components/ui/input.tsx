import type { ComponentProps } from "react";
import { cx } from "./cx";

/** Needs a visible <label> or an aria-label. */
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cx(
        "h-11 w-full rounded-xl border border-border bg-background px-3 text-text placeholder:text-faint",
        className,
      )}
      {...props}
    />
  );
}
