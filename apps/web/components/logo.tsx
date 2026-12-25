import { cx } from "./ui/cx";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cx("grid size-7 shrink-0 place-items-center rounded-lg bg-accent", className)}>
      <svg viewBox="0 0 16 16" className="size-5" fill="none" aria-hidden="true">
        <path
          d="M3.5 12.5v-9l9 9v-9"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <LogoMark />
      <span className="font-heading text-[18px] font-bold tracking-tight">Nexa</span>
    </span>
  );
}
