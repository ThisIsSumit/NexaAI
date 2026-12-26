import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

const DRIFT_SCROLL = 1200;
const MAX_TILT = 8;
/** On narrow screens the pages sit below the text, and the full drift would cover the buttons. */
const NARROW_DRIFT = 0.3;

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
/** Only what is still out of sight may be hidden first. Anything else would flicker. */
const isBelow = (element: HTMLElement) => element.getBoundingClientRect().top > window.innerHeight;

function smoothScroll() {
  const lenis = new Lenis({ anchors: true });
  const tick = (seconds: number) => lenis.raf(seconds * 1000);
  lenis.on("scroll", () => ScrollTrigger.update());
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

/** Brings sections in as they arrive. Elements that arrive together follow one another. */
function reveal(from: gsap.TweenVars) {
  const show = (selector: string, start: string) => {
    const hidden = all(selector).filter(isBelow);
    if (!hidden.length) return;
    gsap.set(hidden, { opacity: 0, ...from });
    ScrollTrigger.batch(hidden, {
      start: `clamp(${start})`,
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, { opacity: 1, y: 0, duration: 0.7, stagger: 0.12, ease: "power3.out" }),
    });
  };
  show('[data-rise="step"]', "top 72%");
  show('[data-rise]:not([data-rise="step"])', "top 90%");
}

function drift(scale: number) {
  for (const page of all("[data-drift]")) {
    gsap.to(page, {
      y: -Number(page.dataset.drift) * scale,
      ease: "none",
      scrollTrigger: { start: 0, end: DRIFT_SCROLL, scrub: true },
    });
  }
}

/** Turns the stack to face the pointer, fully once the pointer is at the edge of the window. */
function tilt() {
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  const stack = document.querySelector<HTMLElement>("[data-tilt]");
  if (!hero || !stack) return;
  const options = { duration: 0.35, ease: "power2.out" };
  const turnX = gsap.quickTo(stack, "rotationX", options);
  const turnY = gsap.quickTo(stack, "rotationY", options);
  const clamp = gsap.utils.clamp(-MAX_TILT, MAX_TILT);

  const onMove = (event: PointerEvent) => {
    // The parent does not turn, so its box is steady.
    const box = stack.parentElement!.getBoundingClientRect();
    const turn = (pointer: number, centre: number, end: number) =>
      clamp((MAX_TILT * (pointer - centre)) / (pointer > centre ? end - centre : centre));
    turnY(turn(event.clientX, box.left + box.width / 2, window.innerWidth));
    turnX(-turn(event.clientY, box.top + box.height / 2, window.innerHeight));
  };
  const onLeave = () => {
    turnX(0);
    turnY(0);
  };
  hero.addEventListener("pointermove", onMove);
  hero.addEventListener("pointerleave", onLeave);
  return () => {
    hero.removeEventListener("pointermove", onMove);
    hero.removeEventListener("pointerleave", onLeave);
  };
}

/** Builds the picture in step with the text beside it, then types the question. */
function pipeline(wide: boolean) {
  const panel = document.querySelector<HTMLElement>("[data-pipeline]");
  const caret = panel?.querySelector<HTMLElement>("[data-caret]");
  const answer = all('[data-rise="step"]').at(-1);
  if (!panel || !caret || !answer) return;

  gsap
    .timeline({
      scrollTrigger: {
        trigger: panel,
        start: "top 70%",
        // Side by side, the last step completes the picture. Stacked, the panel is gone by then.
        ...(wide ? { endTrigger: answer, end: "top 80%" } : { end: "top 25%" }),
        scrub: 0.4,
      },
    })
    .from("[data-bar]", { scaleX: 0, opacity: 0, stagger: 0.12, duration: 0.4 })
    .from("[data-core]", { scale: 0.3, opacity: 0, duration: 0.6 });

  const characters = all("[data-character]");
  // Emptied now, not when the typing starts, so the finished question never shows first.
  gsap.set(characters, { opacity: 0 });
  gsap.set(caret, { x: -caret.offsetLeft });
  const typing = gsap.timeline({
    scrollTrigger: {
      trigger: wide ? answer : panel,
      start: wide ? "top 72%" : "top 25%",
      toggleActions: "play none none reset",
    },
  });
  characters.forEach((character, index) => {
    const end = character.offsetLeft + character.offsetWidth;
    typing
      .set(character, { opacity: 1 }, 0.3 + index * 0.055)
      .set(caret, { x: end - caret.offsetLeft + 2 }, 0.3 + index * 0.055);
  });
}

function strokes() {
  for (const stroke of all("[data-stroke]").filter(isBelow)) {
    gsap.from(stroke, {
      scaleX: 0,
      duration: 0.9,
      ease: "power2.out",
      scrollTrigger: { trigger: stroke, start: "clamp(top 70%)", once: true },
    });
  }
}

/** Starts every scroll effect on the landing page, and returns a function that undoes them. */
export function startEffects() {
  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();
  media.add(
    {
      still: "(prefers-reduced-motion: reduce)",
      wide: "(min-width: 1024px)",
      mouse: "(hover: hover) and (pointer: fine)",
    },
    (context) => {
      const { still, wide, mouse } = context.conditions as Record<string, boolean>;
      if (still) return reveal({});
      const stopScroll = smoothScroll();
      drift(wide ? 1 : NARROW_DRIFT);
      const stopTilt = mouse ? tilt() : undefined;
      pipeline(Boolean(wide));
      strokes();
      reveal({ y: 44 });
      return () => {
        stopTilt?.();
        stopScroll();
      };
    },
  );
  return () => media.revert();
}
