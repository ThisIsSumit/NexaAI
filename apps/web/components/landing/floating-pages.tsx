import type { CSSProperties, ReactNode } from "react";
import { cx } from "../ui/cx";

function Line({ className }: { className: string }) {
  return <span className={cx("block h-[7px] rounded-full", className)} />;
}

interface PageProps {
  /** How far the page moves up over the first 1200 px of scroll. */
  drift: number;
  depth: number;
  float: CSSProperties;
  className: string;
  pageClassName: string;
  children: ReactNode;
}

/**
 * The layers are prepared when the effects load, so none has to be set up in the middle of a scroll.
 * The outer box is moved by scrolling and the inner one floats, so the two never fight.
 */
function Page({ drift, depth, float, className, pageClassName, children }: PageProps) {
  return (
    <div
      data-drift={drift}
      style={{ transform: `translateZ(${depth}px)` }}
      className={cx("absolute motion-safe:awake:will-change-transform", className)}
    >
      <div
        style={float}
        className={cx(
          "size-full animate-float rounded-xl motion-safe:awake:will-change-transform",
          pageClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** The stack of documents in the hero. Decorative: the text beside it says the same thing. */
export function FloatingPages() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-[320px] w-[336px] lg:h-[510px] lg:w-full">
      <div className="absolute top-0 left-0 h-[510px] w-[560px] origin-top-left scale-60 perspective-[1200px] lg:scale-100">
        <div className="absolute inset-0 bg-[radial-gradient(circle_closest-side_at_50%_42%,rgb(124_92_255/0.18),transparent)]" />
        <div
          data-tilt
          className="absolute inset-0 transform-3d motion-safe:awake:will-change-transform"
        >
          <Page
            drift={120}
            depth={0}
            float={{ animationDuration: "7s", animationDelay: "-2s" }}
            className="top-[61px] left-[32px] h-[285px] w-[218px]"
            pageClassName="-rotate-[10deg] bg-paper-back p-6 pt-7"
          >
            <Line className="h-[9px] w-[62%] bg-ink/25" />
            <Line className="mt-4 h-1.5 bg-ink/15" />
            <Line className="mt-2 h-1.5 bg-ink/15" />
            <Line className="mt-2 h-1.5 w-[82%] bg-ink/15" />
          </Page>
          <Page
            drift={260}
            depth={20}
            float={{ animationDuration: "6s", animationDelay: "-4s" }}
            className="top-[24px] left-[313px] h-[311px] w-[241px]"
            pageClassName="rotate-[8deg] bg-paper-mid p-[22px]"
          >
            <span className="font-mono text-[11px] font-medium text-ink-soft/80">
              Q3_Research.pdf
            </span>
            <Line className="mt-2 h-1.5 bg-ink/17" />
            <Line className="mt-2 h-1.5 bg-ink/17" />
            <Line className="mt-2 h-1.5 w-[70%] bg-ink/17" />
            <span className="mt-4 block h-[60px] rounded-lg bg-paper-line" />
          </Page>
          <Page
            drift={420}
            depth={40}
            float={{ animationDuration: "5s" }}
            className="top-[161px] left-[121px] h-[336px] w-[264px]"
            pageClassName="-rotate-2 bg-paper p-[22px] shadow-[0_30px_70px_rgb(0_0_0/0.55)]"
          >
            <span className="flex items-center justify-between font-mono text-[11px] font-medium text-ink-soft">
              Lease_Agreement.pdf
              <span className="rounded-[5px] bg-accent px-1.5 py-px font-semibold text-white">
                [1]
              </span>
            </span>
            <Line className="mt-3 bg-ink/15" />
            <Line className="mt-2.5 w-[84%] bg-ink/15" />
            <span className="relative isolate mt-4 block rounded-[4px] px-1 py-0.5 text-sm/[21px] text-ink lg:text-[13.5px]/[21px]">
              <span className="absolute inset-0 -z-10 origin-left animate-stroke rounded-[4px] bg-highlight [animation-delay:500ms]" />
              Either party may end this lease with 60 days&apos; written notice.
            </span>
            <Line className="mt-4 bg-ink/15" />
            <Line className="mt-2.5 w-[70%] bg-ink/15" />
          </Page>
        </div>
      </div>
    </div>
  );
}
