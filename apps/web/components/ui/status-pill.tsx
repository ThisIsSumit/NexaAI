import type { DocumentStatus } from "@nexa/shared";
import { cx } from "./cx";

const styles = {
  reading: "bg-busy/12 text-busy motion-safe:animate-pulse",
  chunking: "bg-busy/12 text-busy motion-safe:animate-pulse",
  ready: "bg-ready/12 text-ready",
  failed: "bg-failed/12 text-failed",
};

export type PillStatus = keyof typeof styles;

/** Groups the six stored states into the four that people see. */
export const pillStatus: Record<DocumentStatus, PillStatus> = {
  uploaded: "reading",
  parsing: "reading",
  chunking: "chunking",
  embedding: "chunking",
  ready: "ready",
  failed: "failed",
};

export function StatusPill({ status, className }: { status: PillStatus; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-[19px] shrink-0 items-center rounded-full px-[7px] font-mono text-[10px]",
        styles[status],
        className,
      )}
    >
      {status}
    </span>
  );
}
