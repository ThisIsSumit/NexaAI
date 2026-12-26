import type { ChunkBbox } from "./documents";

// The worker uses this to store passages, and the viewer to find them again. Both must read a
// page in exactly the same way, or the stored character offsets would point to other words.

export type Rect = Omit<ChunkBbox[number], "page">;

/** Where a run of characters sits on its page, as fractions of the page size. */
export interface TextSpan extends Rect {
  start: number;
  end: number;
}

type Matrix = [number, number, number, number, number, number];
interface Viewport {
  transform: number[];
  width: number;
  height: number;
}
interface TextItem {
  str: string;
  transform: number[];
  width: number;
  hasEOL: boolean;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Multiplies two PDF transforms. */
function combine(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** Boxes one piece of text. Handles rotated text and pages by boxing all four corners. */
function boxFor(item: TextItem, viewport: Viewport): Rect | null {
  const [a, b, c, d, x, y] = combine(viewport.transform as Matrix, item.transform as Matrix);
  const along = Math.hypot(a, b);
  const up = Math.hypot(c, d);
  if (!along || !up || !item.width) return null;
  const right = [(a / along) * item.width, (b / along) * item.width] as const;
  // The origin is on the baseline. Letters like "g" hang about a fifth of their size below it.
  const top = [c * 0.85, d * 0.85] as const;
  const bottom = [c * -0.2, d * -0.2] as const;
  const xs = [top, bottom].flatMap((edge) => [x + edge[0], x + edge[0] + right[0]]);
  const ys = [top, bottom].flatMap((edge) => [y + edge[1], y + edge[1] + right[1]]);
  const left = clamp(Math.min(...xs) / viewport.width);
  const upper = clamp(Math.min(...ys) / viewport.height);
  const width = clamp(Math.max(...xs) / viewport.width) - left;
  const height = clamp(Math.max(...ys) / viewport.height) - upper;
  return width > 0 && height > 0 ? { x: left, y: upper, width, height } : null;
}

/** Turns the text content that pdf.js gives for a page into text with positions. */
export function readPageText(items: object[], viewport: Viewport) {
  let text = "";
  const spans: TextSpan[] = [];
  for (const entry of items) {
    // Markers of tagged PDFs have no text.
    if (!("str" in entry)) continue;
    const item = entry as TextItem;
    const start = text.length;
    // Postgres cannot store null characters. Swapping one for a space keeps every offset right.
    text += item.str.replaceAll("\0", " ");
    const box = item.str.trim() ? boxFor(item, viewport) : null;
    if (box) spans.push({ start, end: text.length, ...box });
    if (item.hasEOL) text += "\n";
  }
  return { text, spans };
}

/** Finds the rectangles behind a range of characters, joining neighbours on the same line. */
export function locate(spans: TextSpan[], start: number, end: number): Rect[] {
  const rects: Rect[] = [];
  for (const span of spans) {
    if (span.end <= start || span.start >= end) continue;
    const length = span.end - span.start;
    const from = Math.max(0, start - span.start) / length;
    const to = Math.min(length, end - span.start) / length;
    const rect = {
      x: span.x + span.width * from,
      y: span.y,
      width: span.width * (to - from),
      height: span.height,
    };
    const last = rects.at(-1);
    const sameLine = last && Math.abs(last.y - rect.y) < rect.height / 2;
    const gap = last ? rect.x - (last.x + last.width) : Infinity;
    if (last && sameLine && gap > -0.01 && gap < 0.03) {
      const right = Math.max(last.x + last.width, rect.x + rect.width);
      const bottom = Math.max(last.y + last.height, rect.y + rect.height);
      last.y = Math.min(last.y, rect.y);
      last.width = right - last.x;
      last.height = bottom - last.y;
    } else {
      rects.push(rect);
    }
  }
  return rects;
}
