import { cx } from "../ui/cx";
import { openDocument } from "./sample-data";

export function DocumentPane({ inert }: { inert: boolean }) {
  return (
    <main
      inert={inert}
      className="min-w-0 flex-1 overflow-y-auto bg-canvas px-7 pt-[26px] pb-7 max-md:hidden"
    >
      <div className="mx-auto max-w-[724px]">
        <div className="flex justify-between gap-4 px-[22px] font-mono text-[12px]/5">
          <h1 className="truncate font-mono text-faint">{openDocument.name}</h1>
          <p className="shrink-0 text-accent-pale">{openDocument.location}</p>
        </div>
        <article className="mt-3 rounded-[10px] bg-paper px-14 pt-[52px] pb-[42px] text-ink-soft shadow-[0_24px_60px_rgb(0_0_0/0.35)]">
          {openDocument.sections.map((section) => (
            <section key={section.title} className="mb-[31px] last:mb-0">
              <h2 className="mb-[21px] text-[20px]/[28px] font-bold tracking-[0.01em] text-ink">
                {section.title}
              </h2>
              {section.clauses.map((clause) => (
                <p
                  key={clause.text}
                  className={cx(
                    "mb-3.5 rounded-md px-2 py-1 text-[15px]/[26px] tracking-[0.01em] last:mb-0",
                    "highlighted" in clause && "bg-highlight text-ink",
                  )}
                >
                  {clause.text}
                </p>
              ))}
            </section>
          ))}
        </article>
        <p className="mt-6 text-center text-[13px] text-faint">
          Sample text. The viewer for your own files is coming in a later phase.
        </p>
      </div>
    </main>
  );
}
