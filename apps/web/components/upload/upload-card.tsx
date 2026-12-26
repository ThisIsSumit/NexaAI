import Link from "next/link";
import { Button, buttonStyles } from "../ui/button";
import { cx } from "../ui/cx";
import { CheckIcon, FileIcon } from "../ui/icons";
import type { UploadItem } from "./use-uploads";

const steps = ["Reading", "Chunking", "Ready"];

/** For each status: the current step, how full the line is, and what the card says. */
const stages: Record<
  Exclude<UploadItem["status"], "failed">,
  { step: number; progress: number; label: string }
> = {
  uploading: { step: 0, progress: 0, label: "Uploading…" },
  uploaded: { step: 0, progress: 30, label: "Waiting…" },
  parsing: { step: 0, progress: 40, label: "Reading…" },
  chunking: { step: 1, progress: 62, label: "Chunking…" },
  embedding: { step: 1, progress: 85, label: "Embedding…" },
  ready: { step: 3, progress: 100, label: "Ready" },
};

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function Step({ number, label, current }: { number: number; label: string; current: number }) {
  const done = number <= current;
  const active = number === current + 1;
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={cx(
        "flex items-center gap-2 text-[14px] font-medium",
        done ? "text-ready" : active ? "text-accent-pale" : "text-faint",
      )}
    >
      <span className="grid size-[22px] place-items-center rounded-full border border-current font-mono text-[10px]">
        {done ? <CheckIcon width={10} height={10} /> : number}
      </span>
      {label}
      {done && <span className="sr-only">done</span>}
    </li>
  );
}

interface UploadCardProps {
  item: UploadItem;
  onRetry: () => void;
  onDismiss: () => void;
}

export function UploadCard({ item, onRetry, onDismiss }: UploadCardProps) {
  const { status, name } = item;
  const failed = status === "failed";
  const stage = failed ? null : stages[status];
  const progress = status === "uploading" ? item.sent * 30 : (stage?.progress ?? 0);
  const pages = item.pageCount
    ? ` · ${item.pageCount} ${item.pageCount === 1 ? "page" : "pages"}`
    : "";

  return (
    <li
      className={cx(
        "rounded-[18px] border bg-surface-alt px-[22px] pt-5 pb-[19px] max-md:px-4",
        failed ? "border-failed/40" : "border-border",
        status === "ready" && "animate-pop",
      )}
    >
      <div className="flex items-center gap-3.5">
        <span className="grid size-[42px] shrink-0 place-items-center rounded-[10px] bg-tile text-accent-pale">
          <FileIcon />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px]/5 font-semibold tracking-[0.01em]">{name}</p>
          <p
            role="status"
            className={cx(
              "text-[13px]/[18px] tracking-[0.01em]",
              failed ? "text-failed" : "text-faint",
            )}
          >
            {failed ? item.error : `${formatSize(item.sizeBytes)} · ${stage?.label}${pages}`}
          </p>
        </div>
        {status === "ready" && (
          <Link
            href={`/app/documents/${item.id}`}
            aria-label={`Open ${name}`}
            className={cx(
              buttonStyles("outline"),
              "h-8 rounded-lg px-3 text-[13px] max-md:h-11 max-md:px-4",
            )}
          >
            Open
          </Link>
        )}
        {failed && item.retry && (
          <Button variant="outline" size="sm" aria-label={`Retry ${name}`} onClick={onRetry}>
            Retry
          </Button>
        )}
        {failed && !item.retry && (
          <Button variant="outline" size="sm" aria-label={`Dismiss ${name}`} onClick={onDismiss}>
            Dismiss
          </Button>
        )}
      </div>

      {stage && (
        <>
          <div
            role="progressbar"
            aria-label={`Processing ${name}`}
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-[18px] h-1.5 overflow-hidden rounded-full bg-divider"
          >
            <div
              style={{ width: `${progress}%` }}
              className={cx(
                "h-full rounded-full transition-[width] duration-250 ease-out",
                status === "ready" ? "bg-ready" : "animate-shimmer bg-shimmer",
              )}
            />
          </div>
          <ol className="mt-3.5 flex justify-between">
            {steps.map((label, index) => (
              <Step key={label} number={index + 1} label={label} current={stage.step} />
            ))}
          </ol>
        </>
      )}
    </li>
  );
}
