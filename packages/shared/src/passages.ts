import { z } from "zod";
import { splitSentences } from "./citations";

/** Which passage to look around, as it arrives in a query string. */
export const passageRangeSchema = z
  .object({
    /** Missing for formats without pages. */
    page: z.coerce.number().int().positive().optional(),
    start: z.coerce.number().int().nonnegative(),
    end: z.coerce.number().int().positive(),
  })
  .refine(({ start, end }) => end > start, "The passage is empty.");

export const passageContextSchema = z.object({ before: z.string(), after: z.string() });
export type PassageContext = z.infer<typeof passageContextSchema>;

/** Rebuilds a text from its chunks, which overlap. Offsets stay the same. */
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

const MAX_CONTEXT = 200;
const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/** The sentence or clause on either side of a passage. Long ones are cut on the far side. */
export function surroundings(text: string, start: number, end: number): PassageContext {
  const sentences = splitSentences(text);
  const previous = sentences.findLast((sentence) => sentence.start < start);
  const next = sentences.find((sentence) => sentence.end > end);
  const before = previous ? tidy(text.slice(previous.start, Math.min(previous.end, start))) : "";
  const after = next ? tidy(text.slice(Math.max(next.start, end), next.end)) : "";
  return {
    before:
      before.length > MAX_CONTEXT ? `…${before.slice(-MAX_CONTEXT).replace(/^\S*\s/, "")}` : before,
    after:
      after.length > MAX_CONTEXT ? `${after.slice(0, MAX_CONTEXT).replace(/\s\S*$/, "")}…` : after,
  };
}
