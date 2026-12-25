import { cx } from "./cx";

/** Stands in for loading content. Size it with className. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("block rounded-md bg-selected motion-safe:animate-pulse", className)}
    />
  );
}
