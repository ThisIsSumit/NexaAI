import type { DocumentStatus } from "@nexa/shared";
import { cx } from "../ui/cx";
import { pillStatus, type PillStatus } from "../ui/status-pill";

const labels: Record<PillStatus, string> = {
  reading: "Reading…",
  chunking: "Chunking…",
  ready: "Ready",
  failed: "Failed",
};

const colors: Record<PillStatus, string> = {
  reading: "text-busy",
  chunking: "text-busy",
  ready: "text-ready",
  failed: "text-failed",
};

interface DocumentStatusLineProps {
  status: DocumentStatus;
  pageCount: number | null;
  className?: string;
}

/** "Ready · 12 pages". */
export function DocumentStatusLine({ status, pageCount, className }: DocumentStatusLineProps) {
  const kind = pillStatus[status];
  return (
    <span className={cx("block truncate tracking-[0.02em]", colors[kind], className)}>
      {labels[kind]}
      {pageCount !== null && ` · ${pageCount} ${pageCount === 1 ? "page" : "pages"}`}
    </span>
  );
}
