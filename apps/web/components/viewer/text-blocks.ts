export interface Block {
  start: number;
  text: string;
}

/** Rebuilds a document's text from its chunks, which overlap. Offsets stay the same. */
export function joinChunks(chunks: { charStart: number; text: string }[]) {
  let text = "";
  for (const chunk of chunks) {
    // Chunks only ever leave out the white space between them.
    const gap = chunk.charStart - text.length;
    if (gap > 0) text += gap === 1 ? " " : "\n".repeat(gap);
    text += chunk.text.slice(text.length - chunk.charStart);
  }
  return text;
}

/** The paragraphs, which blank lines separate, with their positions. */
export const toBlocks = (text: string): Block[] =>
  [...text.matchAll(/[^\n]*\S[^]*?(?=\n[^\S\n]*\n|\s*$)/g)].map((paragraph) => ({
    start: paragraph.index,
    text: paragraph[0],
  }));

/** The part of a block that belongs to a passage, or null. */
export function overlap({ start, text }: Block, charStart: number, charEnd: number) {
  const from = Math.max(0, charStart - start);
  const to = Math.min(text.length, charEnd - start);
  return from < to ? { from, to } : null;
}
