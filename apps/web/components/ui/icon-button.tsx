import type { ComponentProps, ReactNode } from "react";
import { buttonStyles, type ButtonVariant } from "./button";
import { cx } from "./cx";
import { Tooltip } from "./tooltip";

interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label" | "children"> {
  /** Required: becomes the aria-label and the tooltip. */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
}

export function IconButton({
  label,
  icon,
  variant = "outline",
  type = "button",
  className,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip text={label}>
      <button
        type={type}
        aria-label={label}
        className={cx(buttonStyles(variant), "size-8 rounded-lg max-md:size-11", className)}
        {...props}
      >
        {icon}
      </button>
    </Tooltip>
  );
}
