const SIGNS = ["pointerdown", "touchstart", "wheel", "keydown", "scroll"] as const;

let waiting: Promise<void> | undefined;

/**
 * Resolves when the animation libraries should load. Starting them takes long enough to drop
 * frames, so with a mouse that happens as soon as the page has loaded and is idle, before the
 * first scroll. Phones wait for the first touch: their processors are slower, and touch scrolling
 * runs apart from scripts, so it stays smooth meanwhile.
 */
export function whenReady() {
  waiting ??= new Promise((resolve) => {
    const idle = () => {
      if ("requestIdleCallback" in window) requestIdleCallback(done, { timeout: 1000 });
      else done();
    };
    const done = () => {
      for (const sign of SIGNS) window.removeEventListener(sign, done);
      window.removeEventListener("load", idle);
      resolve();
    };
    for (const sign of SIGNS) window.addEventListener(sign, done, { passive: true });
    // Opened part-way down, from a link to a section or by going back.
    if (window.scrollY > 0) done();
    else if (window.matchMedia("(pointer: fine)").matches) {
      if (document.readyState === "complete") idle();
      else window.addEventListener("load", idle);
    }
  });
  return waiting;
}
