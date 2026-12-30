import { FileIcon, SearchIcon } from "../ui/icons";
import { ButtonLink, Lift } from "./motion";

// Phones use a short scale of text sizes across this page. Each extra size costs layout time.
const features = [
  {
    icon: <span className="font-mono text-[13px] font-medium lg:text-[15px]">[1]</span>,
    title: "Cited answers",
    text: "Every claim links back to its page and line. Click to jump there, highlighted.",
  },
  {
    icon: <SearchIcon />,
    title: "Find any document fast",
    text: "Type part of a file or folder name, and jump straight to it.",
  },
  {
    icon: <FileIcon />,
    title: "More than PDFs",
    text: "Upload Word documents, text files and Markdown too, and ask about them the same way.",
  },
];

export function Features() {
  return (
    <section
      id="features"
      aria-label="Features"
      className="landing-width mt-24 scroll-mt-10 lg:mt-40"
    >
      <ul className="grid gap-5 md:grid-cols-3">
        {features.map(({ icon, title, text }) => (
          <li key={title} data-rise>
            <Lift className="h-full rounded-[20px] border border-divider bg-surface-alt p-7">
              <span
                aria-hidden="true"
                className="grid size-11 place-items-center rounded-xl bg-tile text-accent-soft"
              >
                {icon}
              </span>
              <h2 className="mt-[18px] text-[21px]/8 font-bold tracking-[-0.02em]">{title}</h2>
              <p className="mt-1.5 text-base/[26px] text-muted lg:text-[15px]/[25px]">{text}</p>
            </Lift>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FinalCall() {
  return (
    <section className="landing-width mt-28 text-center lg:mt-[166px]">
      <div data-rise aria-hidden="true" className="relative mx-auto h-[110px] w-[180px]">
        <span className="absolute inset-0 translate-y-6 -rotate-6 rounded-[10px] bg-paper-back/75" />
        <span className="absolute inset-0 translate-y-3 rotate-3 rounded-[10px] bg-paper-back" />
        <span className="absolute inset-0 rounded-[10px] bg-paper shadow-[0_14px_36px_rgb(0_0_0/0.45)]" />
      </div>
      <h2
        data-rise
        className="mt-[68px] text-[40px]/[1.1] font-bold tracking-[-0.035em] lg:text-[60px]/[1.1]"
      >
        Stop searching. Start asking.
      </h2>
      <p data-rise className="mt-4 text-base/7 text-balance text-muted lg:text-[18px]/7">
        Bring your first document. Nexa does the reading.
      </p>
      <div data-rise className="mt-[31px]">
        <ButtonLink
          href="/signup"
          variant="glow"
          className="h-[55px] rounded-[14px] px-[30px] text-base lg:text-[17px]"
        >
          Start free
        </ButtonLink>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-[100px] border-t border-divider px-5 py-6 text-center text-sm/5 text-faint lg:text-[13px]/5">
      Nexa · built with Next.js, PostgreSQL + pgvector and Redis
    </footer>
  );
}
