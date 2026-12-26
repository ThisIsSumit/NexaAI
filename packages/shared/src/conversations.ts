import { z } from "zod";
import { chunkBboxSchema } from "./documents";

export const messageRoles = ["user", "assistant"] as const;
export const messageRoleSchema = z.enum(messageRoles);
export type MessageRole = z.infer<typeof messageRoleSchema>;

/** The passage behind one [n] marker. The first citation belongs to the first marker, and so on. */
export const citationSchema = z.object({
  n: z.int().positive(),
  chunkId: z.uuid(),
  documentId: z.uuid(),
  page: z.int().positive().nullable(),
  /** The clause number printed before the quote, such as "7.2". */
  section: z.string().nullable(),
  /** Where the quote is, counted like the chunk's own offsets. */
  charStart: z.int().nonnegative(),
  charEnd: z.int().positive(),
  bbox: chunkBboxSchema.nullable(),
  /** The sentence of the chunk that best matches the claim. Always copied from the document. */
  quote: z.string(),
});
export type Citation = z.infer<typeof citationSchema>;
