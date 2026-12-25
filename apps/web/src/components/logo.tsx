export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <span className="grid size-7 place-items-center rounded-lg bg-accent">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
          <path
            d="M3.5 12.5v-9l9 9v-9"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="font-heading font-bold tracking-tight">Nexa</span>
    </span>
  );
}
