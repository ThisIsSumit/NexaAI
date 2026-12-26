import type { Citation } from "@nexa/shared";

/** The citation being shown. */
export interface Passage {
  /** Identifies the pill that was clicked. */
  id: string;
  citation: Citation;
  /** Changes with every click, so clicking the same pill again returns to the passage. */
  jump: number;
}

/** The whole marker stroke. It is shared between the lines, which are drawn one by one. */
export const STROKE_MS = 900;

export const strokeStyle = (index: number, count: number) => ({
  animationDuration: `${STROKE_MS / count}ms`,
  animationDelay: `${(STROKE_MS / count) * index}ms`,
});

/** Where the passage should end up: about a third of the way down the pane. */
export const RESTING_PLACE = 0.3;
