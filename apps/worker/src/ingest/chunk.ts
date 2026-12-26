import { locate, type ChunkBbox } from "@nexa/shared";
import { countTokens } from "./tokens";
import type { ParsedPage } from "./types";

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
