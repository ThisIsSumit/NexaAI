import type { Metadata } from "next";
import { CitedDemo } from "../../components/landing/cited-demo";
import { Features, FinalCall, SiteFooter } from "../../components/landing/closing";
import { Hero, SiteHeader } from "../../components/landing/hero";
import { HowItWorks } from "../../components/landing/how-it-works";
import { LandingEffects } from "../../components/landing/landing-effects";
import { MotionProvider } from "../../components/landing/motion";

export const metadata: Metadata = {
  title: "Nexa · Ask your documents anything",
  description:
    "Drop in PDFs, contracts and notes. Nexa answers from your files and cites every claim.",
};

export default function LandingPage() {
  return (
    <MotionProvider>
      {/* clip, not hidden: a scroll container here would stop the pinned panel from sticking. */}
      <div className="overflow-x-clip">
        <SiteHeader />
        <main>
          <Hero />
          <HowItWorks />
          <section
            id="cited-answers"
            aria-labelledby="cited-answers-title"
            className="landing-width mt-24 scroll-mt-10 lg:mt-14"
          >
            <div data-rise className="text-center">
              <h2
                id="cited-answers-title"
                className="text-[32px]/[1.15] font-bold tracking-[-0.035em] text-balance lg:text-[52px]/[1.15]"
              >
                Every answer shows its work.
              </h2>
              <p className="mx-auto mt-3 max-w-[520px] text-base text-muted lg:text-[18px]/[23px]">
                Tap a citation and the source opens at the exact passage, highlighted.
              </p>
            </div>
            <CitedDemo />
          </section>
          <Features />
          <FinalCall />
        </main>
        <SiteFooter />
      </div>
      <LandingEffects />
    </MotionProvider>
  );
}
