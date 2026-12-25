import type { ChunkBbox } from "@nexa/shared";
import { countTokens } from "./tokens";
import type { ParsedPage, Rect, TextSpan } from "./types";

export const CHUNK_TOKENS = 500;
export const OVERLAP_TOKENS = 80;
/** A chunk may end early at a sentence, but not before this share of its size. */
const MIN_FILL = 0.6;
/** Longer runs without spaces, such as URLs or Chinese text, are cut into pieces. */
const MAX_WORD_CHARS = 40;

export interface Chunk {
  ordinal: number;
  page: number | null;
  text: string;
  charStart: number;
  charEnd: number;
  bbox: ChunkBbox | null;
  tokenCount: number;
}

interface Word {
  start: number;
  end: number;
  tokens: number;
  endsSentence: boolean;
}

function splitWords(text: string): Word[] {
  const words: Word[] = [];
  let previousEnd = 0;
  for (const match of text.matchAll(/\S+/g)) {
    const matchEnd = match.index + match[0].length;
    for (let start = match.index; start < matchEnd;) {
      let end = Math.min(start + MAX_WORD_CHARS, matchEnd);
      // Never cut between the two halves of a character such as an emoji.
      if (end < matchEnd && /[\uD800-\uDBFF]/.test(text.charAt(end - 1))) end -= 1;
      words.push({
        start,
        end,
        // The space before a word is part of its token.
        tokens: countTokens(text.slice(previousEnd, end)),
        endsSentence: end === matchEnd && /[.!?。！？]["'”’)\]]*$/.test(match[0]),
      });
      previousEnd = end;
      start = end;
    }
  }
  return words;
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

/** Splits each page separately, so a chunk never crosses a page. */
export function chunkPages(pages: ParsedPage[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const { page, text, spans } of pages) {
    const words = splitWords(text);
    let from = 0;
    while (from < words.length) {
      let to = from;
      let tokens = 0;
      let sentenceEnd = -1;
      while (to < words.length && tokens + words[to]!.tokens <= CHUNK_TOKENS) {
        tokens += words[to]!.tokens;
        if (words[to]!.endsSentence && tokens >= CHUNK_TOKENS * MIN_FILL) sentenceEnd = to + 1;
        to += 1;
      }
      if (to < words.length && sentenceEnd !== -1) to = sentenceEnd;
      to = Math.max(to, from + 1);

      const charStart = words[from]!.start;
      const charEnd = words[to - 1]!.end;
      const content = text.slice(charStart, charEnd);
      const rects = page === null ? [] : locate(spans, charStart, charEnd);
      chunks.push({
        ordinal: chunks.length,
        page,
        text: content,
        charStart,
        charEnd,
        bbox: page !== null && rects.length > 0 ? rects.map((rect) => ({ page, ...rect })) : null,
        tokenCount: countTokens(content),
      });
      if (to === words.length) break;

      let next = to;
      let overlap = 0;
      while (next - 1 > from && overlap + words[next - 1]!.tokens <= OVERLAP_TOKENS) {
        next -= 1;
        overlap += words[next]!.tokens;
      }
      from = next;
    }
  }
  return chunks;
}
