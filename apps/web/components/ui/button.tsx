import type { ComponentProps } from "react";
import { cx } from "./cx";

const variants = {
  /** Violet. For AI moments, and where the designs use it. */
  primary: "bg-accent text-white hover:bg-accent/85",
  outline: "border border-border text-muted hover:bg-surface hover:text-text",
  ghost: "text-muted hover:bg-surface hover:text-text",
};

export type ButtonVariant = keyof typeof variants;

export function buttonStyles(variant: ButtonVariant) {
  return cx(
    "inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors duration-150",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
  );
}

const sizes = {
  sm: "h-8 max-md:h-11 max-md:px-3.5 gap-2 rounded-lg px-2.5 text-[13px]",
  md: "h-11 gap-2 rounded-xl px-5 text-[15px] font-semibold",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
}

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={cx(buttonStyles(variant), sizes[size], className)} {...props} />
  );
}
