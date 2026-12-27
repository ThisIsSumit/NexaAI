import Link from "next/link";
import { LogoMark } from "../logo";
import { FloatingPages } from "./floating-pages";
import { ButtonLink } from "./motion";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#cited-answers", label: "Cited answers" },
  { href: "#features", label: "Features" },
];

export function SiteHeader() {
  return (
    <header className="landing-width flex h-[84px] items-center justify-between">
      <Link href="/" className="flex items-center gap-2.5">
        <LogoMark className="size-[30px]!" />
        <span className="font-heading text-[21px] font-bold tracking-tight">Nexa</span>
      </Link>
      <nav aria-label="Main" className="flex items-center gap-4 text-sm md:gap-7 lg:text-[15px]">
        {links.map(({ href, label }) => (
          <a
            key={href}
            href={href}
            className="hidden text-muted transition-colors duration-150 hover:text-text md:block"
          >
            {label}
          </a>
        ))}
        <Link
          href="/signin"
          className="shrink-0 whitespace-nowrap text-muted transition-colors duration-150 hover:text-text"
        >
          Sign in
        </Link>
        <ButtonLink href="/signup" variant="solid" className="h-[39px] rounded-[10px] px-4">
          Create account
        </ButtonLink>
      </nav>
    </header>
  );
}

export function Hero() {
  return (
    // As wide as the window, so the pages keep facing the pointer beside the text column too.
    <section data-hero className="lg:pb-[190px]">
      <div className="landing-width grid gap-12 pt-8 lg:grid-cols-[1fr_560px] lg:gap-0 lg:pt-[55px]">
        <div>
          <p className="inline-flex h-[31px] items-center gap-2 rounded-full border border-accent/30 bg-accent/12 px-3 font-mono text-[13px] text-accent-pale">
            <span aria-hidden="true" className="relative size-[7px] rounded-full bg-accent">
              <span className="absolute inset-0 animate-ping rounded-full bg-accent" />
            </span>
            AI document workspace
          </p>
          <h1 className="mt-6 text-[clamp(52px,15vw,82px)]/none font-bold tracking-[-0.045em]">
            Ask your
            <br />
            documents
            <br />
            <span className="text-accent-soft">anything.</span>
          </h1>
          <p className="mt-4 max-w-[510px] text-base/7 text-muted lg:text-[19px]/[31px]">
            Drop in PDFs, contracts and notes. Nexa answers from your files and cites every claim,
            so you can click straight to the line it came from.
          </p>
          <div className="mt-8 flex flex-wrap gap-3.5 text-base">
            <ButtonLink href="/demo" variant="glow" className="h-[52px] rounded-[13px] px-6">
              Try the workspace →
            </ButtonLink>
            <ButtonLink
              href="#how-it-works"
              variant="outline"
              className="h-[52px] rounded-[13px] px-[22px]"
            >
              See how it works
            </ButtonLink>
          </div>
          <p className="mt-7 hidden font-mono text-[13px] text-faint motion-safe:lg:block">
            ↓ scroll — the pages drift at different depths
          </p>
        </div>
        <FloatingPages />
      </div>
    </section>
  );
}
