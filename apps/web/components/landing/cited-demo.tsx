"use client";

import * as m from "motion/react-m";
import { useState } from "react";
import { LogoMark } from "../logo";
import { cx } from "../ui/cx";

const sources = [
  {
    location: "p. 4 · §7.2",
    before: "7.1 The tenant shall pay rent on or before the fifth day of each month.",
    passage:
      "7.2 Either party may end this lease with sixty (60) days' written notice to the other.",
    after: "7.3 Notice must be delivered by email or registered post.",
  },
  {
    location: "p. 6 · §9.2",
    before: "9.1 The deposit is held for the full length of the lease.",
    passage:
      "9.2 If the tenant leaves early, the deposit covers one month's rent owed to the landlord.",
    after: "9.3 Any balance is returned within thirty days.",
  },
];

/** A worked example. Both citations open their passage in the source card, as in the workspace. */
export function CitedDemo() {
  const [chosen, setChosen] = useState<number | null>(null);
  const shown = chosen ?? 0;
  const source = sources[shown]!;

  const pill = (index: number) => (
    <button
      type="button"
      aria-label={`Show source ${index + 1}`}
      aria-pressed={shown === index}
      onClick={() => setChosen(index)}
      className={cx(
        "relative -top-px mx-px inline-grid h-5 min-w-[19px] cursor-pointer place-items-center rounded-[5px] px-1 align-middle font-mono text-[11px] font-semibold text-white transition-colors duration-150 hover:bg-accent",
        shown === index ? "bg-accent" : "bg-cite",
      )}
    >
      {index + 1}
    </button>
  );

  return (
    <div className="mt-11 grid gap-6 lg:grid-cols-[609px_1fr]">
      <div
        data-rise
        className="rounded-[22px] border border-divider bg-surface-alt p-5 text-base sm:p-7"
      >
        <p className="ml-auto w-fit rounded-[14px] rounded-br-[4px] bg-bubble px-4 py-2 text-base/[25px] lg:text-[15.5px]/[25px]">
          What&apos;s the notice period, and what happens to my deposit?
        </p>
        <div className="mt-[18px] flex gap-3">
          <LogoMark className="size-[30px]!" />
          <div>
            <p className="pt-1 leading-[27px]">
              Either party can end the lease with <strong>60 days&apos; written notice</strong>{" "}
              {pill(0)}. If you leave early, the deposit covers{" "}
              <strong>one month&apos;s rent</strong> {pill(1)}
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-[18px] w-0.5 bg-accent-soft align-middle awake:animate-caret"
              />
            </p>
            <p className="mt-[22px] flex flex-wrap gap-2 text-sm text-muted lg:text-[13.5px]">
              <span className="rounded-full border border-border px-3 py-1">
                Can rent go up mid-lease?
              </span>
              <span className="rounded-full border border-border px-3 py-1">
                Summarize clause 7
              </span>
            </p>
          </div>
        </div>
      </div>
      <div
        data-rise
        aria-live="polite"
        className="rounded-[22px] bg-paper p-5 text-sm/[25px] text-ink-soft/90 sm:p-7 lg:text-[14.25px]/[25px]"
      >
        <p className="flex justify-between font-mono text-[13px]/5">
          <span>Lease_Agreement.pdf</span>
          <span>{source.location}</span>
        </p>
        <m.div
          key={chosen}
          initial={chosen === null ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <p className="mt-3.5">{source.before}</p>
          <p className="relative isolate my-3 rounded-[4px] px-[5px] py-px text-ink lg:pr-5">
            {/* Scrolling draws the first stroke. Later ones are drawn when a citation is chosen. */}
            <span
              aria-hidden="true"
              data-stroke={chosen === null ? "" : undefined}
              className={cx(
                "absolute inset-0 -z-10 origin-left rounded-[4px] bg-highlight",
                chosen !== null && "animate-stroke",
              )}
            />
            {source.passage}
          </p>
          <p>{source.after}</p>
        </m.div>
      </div>
    </div>
  );
}
