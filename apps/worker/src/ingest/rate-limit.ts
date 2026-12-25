import { setTimeout as sleep } from "node:timers/promises";

/** Slightly over a minute, because the service's clock starts when a request arrives. */
const WINDOW_MS = 61_000;

/** Holds requests back so any one-minute window stays within both limits. */
export class RateLimiter {
  private recent: { at: number; tokens: number }[] = [];
  private queue: Promise<void> = Promise.resolve();

  constructor(
    readonly requestsPerWindow: number,
    readonly tokensPerWindow: number,
    private readonly windowMs = WINDOW_MS,
  ) {}

  /** Resolves when a request of this size may be sent. Callers are served in order. */
  acquire(tokens: number): Promise<void> {
    this.queue = this.queue.then(() => this.waitForRoom(tokens));
    return this.queue;
  }

  private async waitForRoom(tokens: number) {
    for (;;) {
      const now = performance.now();
      this.recent = this.recent.filter(({ at }) => now - at < this.windowMs);
      const used = this.recent.reduce((sum, request) => sum + request.tokens, 0);
      const [oldest] = this.recent;
      const fits =
        this.recent.length < this.requestsPerWindow && used + tokens <= this.tokensPerWindow;
      // A request over the whole limit can never fit, so it goes alone and the service decides.
      if (!oldest || fits) {
        this.recent.push({ at: now, tokens });
        return;
      }
      await sleep(Math.ceil(oldest.at + this.windowMs - now));
    }
  }
}
