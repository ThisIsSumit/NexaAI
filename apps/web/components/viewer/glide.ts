const DURATION_MS = 280;
/** Longer trips start this many screens away, so they are as quick as short ones. */
const MAX_SCREENS = 1.5;

const latest = new WeakMap<HTMLElement, symbol>();

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls smoothly, or at once under reduced motion. The reader's own scrolling interrupts it. */
export function glide(element: HTMLElement, top: number): Promise<void> {
  const token = Symbol();
  latest.set(element, token);
  const target = Math.max(0, Math.min(top, element.scrollHeight - element.clientHeight));
  if (prefersReducedMotion()) {
    element.scrollTop = target;
    return Promise.resolve();
  }
  const limit = element.clientHeight * MAX_SCREENS;
  const start = Math.max(target - limit, Math.min(element.scrollTop, target + limit));
  const interrupt = () => latest.delete(element);
  element.addEventListener("wheel", interrupt, { once: true, passive: true });
  element.addEventListener("touchstart", interrupt, { once: true, passive: true });
  return new Promise<void>((resolve) => {
    const began = performance.now();
    const step = (now: number) => {
      if (latest.get(element) !== token) return resolve();
      const progress = Math.min(1, Math.max(0, (now - began) / DURATION_MS));
      element.scrollTop = start + (target - start) * (1 - (1 - progress) ** 3);
      if (progress === 1) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).finally(() => {
    element.removeEventListener("wheel", interrupt);
    element.removeEventListener("touchstart", interrupt);
  });
}
