import type { Source } from "./chat";
import type { Citation } from "./conversations";

// Runs on the server when an answer is saved, and in the browser while it streams, so both
// always agree on what a marker points to.

/** Matches [1], and also [1, 2], which models sometimes write. */
const MARKER = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
const MAX_QUOTE = 400;

interface Range {
  start: number;
  end: number;
}

/** Splits a passage into sentences and numbered clauses, keeping their positions. */
export function splitSentences(text: string): Range[] {
  const ranges: Range[] = [];
  let start = 0;
  const add = (end: number) => {
    const piece = text.slice(start, end);
    // "7." belongs to the heading that follows it.
    if (/^\s*\d+(\.\d+)*\.?\s*$/.test(piece) && end < text.length) return;
    const from = start + (piece.length - piece.trimStart().length);
    const to = start + piece.trimEnd().length;
    if (to > from) ranges.push({ start: from, end: to });
    start = end;
  };
  // Ends of sentences, blank lines, and new lines that start with a clause number or a bullet.
  for (const match of text.matchAll(
    /(?<=[.!?]["'”’)]?)\s+|\n\s*\n|\n(?=\s*(?:\d+\.\s|\d+(?:\.\d+)+\.?\s|[-•*]\s))/g,
  ))
    add(match.index + match[0].length);
  add(text.length);
  return ranges;
}

const FILLER = new Set(
  "the and for with that this from are was were not you your any all may can will has have".split(
    " ",
  ),
);

/** Word beginnings, so that "terminate" and "termination" count as the same word. */
const wordsOf = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
      .filter((word) => /\d/.test(word) || (word.length > 2 && !FILLER.has(word)))
      .map((word) => word.slice(0, 5)),
  );

/** Picks the sentence that shares the most words with the claim. Rare words count for more. */
function findQuote(text: string, claim: string): Range {
  const sentences = splitSentences(text).map((range) => ({
    range,
    words: wordsOf(text.slice(range.start, range.end)),
  }));
  const claimed = [...wordsOf(claim)].map((word) => ({
    word,
    weight: 1 / Math.max(1, sentences.filter(({ words }) => words.has(word)).length),
  }));
  let best: Range = { start: 0, end: text.length };
  let bestScore = -1;
  for (const { range, words } of sentences) {
    const score = claimed.reduce(
      (sum, { word, weight }) => sum + (words.has(word) ? weight : 0),
      0,
    );
    if (score > bestScore) [best, bestScore] = [range, score];
  }
  return { start: best.start, end: Math.min(best.end, best.start + MAX_QUOTE) };
}

/** The last clause number printed at the start of a line, at or before the quote. */
function findSection(text: string, quoteStart: number) {
  const pattern = /^[^\S\n]*(?:§\s*)?(?:(\d{1,3}(?:\.\d{1,3})+)\.?|(\d{1,3})\.)\s+(?=\p{Lu})/gmu;
  let section: string | null = null;
  for (const match of text.matchAll(pattern)) {
    if (match.index > quoteStart) break;
    section = match[1] ?? match[2] ?? null;
  }
  return section;
}

/** Keeps the rectangles of the quoted lines, when there is exactly one rectangle per line. */
function narrowBbox({ bbox, text }: Source, { start, end }: Range) {
  if (!bbox) return null;
  const lines = [...text.matchAll(/[^\n]+/g)].filter((line) => line[0].trim());
  if (lines.length !== bbox.length) return bbox;
  return bbox.filter((_, i) => {
    const line = lines[i]!;
    return line.index < end && line.index + line[0].length > start;
  });
}

/** The words just before a marker, back to the start of their sentence. */
function claimBefore(answer: string, index: number) {
  const before = answer
    .slice(0, index)
    .replace(MARKER, "")
    .replace(/[\s.!?]+$/, "");
  return before.split(/[.!?]\s+|\n/).at(-1) ?? "";
}

function cite(source: Source, n: number, claim: string): Citation {
  const range = findQuote(source.text, claim);
  return {
    n,
    chunkId: source.id,
    documentId: source.documentId,
    page: source.page,
    section: findSection(source.text, range.start),
    charStart: source.charStart + range.start,
    charEnd: source.charStart + range.end,
    bbox: narrowBbox(source, range),
    quote: source.text.slice(range.start, range.end).replace(/\s+/g, " "),
  };
}

/**
 * Drops markers without a matching source, and describes the rest. There is one citation per
 * marker, in the same order, because two claims can rest on different sentences of one source.
 */
export function resolveCitations(answer: string, sources: Source[]) {
  const content = answer
    .replace(/[^\S\n]*\[(\d+(?:\s*,\s*\d+)*)\]/g, (match, list: string) => {
      const valid = [...new Set(list.split(",").map(Number))].filter((n) => sources[n - 1]);
      const space = /^\s/.test(match) ? " " : "";
      return valid.length > 0 ? space + valid.map((n) => `[${n}]`).join("") : "";
    })
    .trim();
  const citations = [...content.matchAll(MARKER)].map((match) => {
    const n = Number(match[1]);
    return cite(sources[n - 1]!, n, claimBefore(content, match.index));
  });
  return { content, citations };
}

export const withoutMarkers = (text: string) => text.replace(/[^\S\n]*\[\d+(?:\s*,\s*\d+)*\]/g, "");
