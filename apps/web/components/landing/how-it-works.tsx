import { SearchIcon } from "../ui/icons";

const steps = [
  {
    label: "01 — Read",
    title: "Drop in any document.",
    text: "PDFs, contracts, research papers, notes. Nexa parses the text in the background while you keep working.",
  },
  {
    label: "02 — Understand",
    title: "Split, embed, remember.",
    text: "Each file becomes small overlapping chunks, turned into vectors and stored in PostgreSQL with pgvector.",
  },
  {
    label: "03 — Answer",
    title: "Ask. Get cited answers.",
    text: "Hybrid search finds the right passages. The answer streams in with a citation on every claim, or says plainly that it is not in your files.",
  },
];

const QUESTION = "What's the notice period?";
const BAR_WIDTHS = [152, 122, 162, 102, 142, 92];

/** Dot positions around the core, in px from its centre. The two rings turn at different speeds. */
const RINGS = [
  {
    duration: "26s",
    dots: [
      [-10, -82],
      [-66, -56],
      [-86, -22],
      [-46, 64],
      [24, 64],
      [78, -46],
    ],
  },
  {
    duration: "18s",
    dots: [
      [-40, -66],
      [-78, 24],
      [-6, 74],
      [64, 34],
      [44, -16],
      [54, -62],
    ],
  },
] as const;

/** Document → chunks → vectors, with a question below. Everything shows if scripts do not run. */
function Pipeline() {
  return (
    <div
      data-pipeline
      aria-hidden="true"
      className="relative h-[270px] overflow-hidden rounded-3xl border border-divider bg-surface-alt lg:h-[462px]"
    >
      <div className="absolute top-0 left-1/2 h-[380px] w-[592px] origin-top -translate-x-1/2 scale-[0.57] sm:scale-90 lg:scale-100">
        <div className="absolute top-[61px] left-[37px] h-[140px] w-[110px] -rotate-6 rounded-lg bg-paper-mid p-[15px]">
          <span className="block h-[5px] rounded-full bg-ink/17" />
          <span className="mt-[7px] block h-[5px] rounded-full bg-ink/17" />
          <span className="mt-[7px] block h-[5px] w-[70%] rounded-full bg-ink/17" />
        </div>
        <div className="absolute top-[70px] left-[170px] grid gap-2">
          {BAR_WIDTHS.map((width) => (
            <span
              key={width}
              data-bar
              style={{ width }}
              className="h-4 origin-left rounded-[4px] border border-cite bg-raised"
            />
          ))}
        </div>
        <div data-core className="absolute top-[160px] left-[444px]">
          <span className="absolute -inset-[95px] rounded-full bg-[radial-gradient(circle,rgb(124_92_255/0.32),transparent_68%)]" />
          <span className="absolute -inset-6 rounded-full bg-accent" />
          {RINGS.map(({ duration, dots }) => (
            <span
              key={duration}
              style={{ animationDuration: duration }}
              className="absolute size-0 awake:animate-orbit"
            >
              {dots.map(([x, y]) => (
                <span
                  key={x}
                  style={{ left: x - 4, top: y - 4 }}
                  className="absolute size-2 rounded-full bg-accent-soft"
                />
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-5 bottom-5 flex h-[51px] items-center gap-3 rounded-[14px] border border-border bg-background px-5 text-sm lg:inset-x-9 lg:bottom-9">
        <SearchIcon className="text-accent-soft" />
        <span className="relative flex items-center whitespace-pre">
          {[...QUESTION].map((character, index) => (
            <span key={index} data-character>
              {character}
            </span>
          ))}
          <span data-caret className="ml-2.5 h-[18px] w-0.5 bg-accent-soft awake:animate-caret" />
        </span>
      </div>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-label="How it works"
      className="landing-width mt-20 scroll-mt-10 lg:mt-0 lg:grid lg:grid-cols-[592px_1fr] lg:gap-14"
    >
      <div>
        <div className="motion-safe:lg:sticky motion-safe:lg:top-[max(24px,calc(50vh-231px))]">
          <Pipeline />
        </div>
      </div>
      <ol className="mt-12 grid gap-14 lg:mt-0 lg:block lg:pt-[42px] lg:pb-24">
        {steps.map(({ label, title, text }) => (
          <li key={label} data-rise="step" className="lg:h-[283px]">
            <p className="font-mono text-[13px] text-accent-soft uppercase">{label}</p>
            <h2 className="mt-2 text-[32px]/tight font-bold tracking-[-0.04em] lg:text-[40px]/[48px]">
              {title}
            </h2>
            <p className="mt-3 max-w-[440px] text-base/7 text-muted lg:text-[17px]/7">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
