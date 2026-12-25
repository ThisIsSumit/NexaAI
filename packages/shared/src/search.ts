import { z } from "zod";

export const DEFAULT_RESULTS = 8;

export const questionSchema = z
  .string()
  .trim()
  .min(1, "Enter a question.")
  .max(2_000, "Questions can be up to 2,000 characters.");

export const searchOptionsSchema = z.object({
  /** Limits the search to these documents. Leave out to search the whole workspace. */
  documentIds: z.array(z.uuid("Invalid document id.")).max(100).optional(),
  /** How many passages to return. */
  k: z.coerce.number().int().min(1).max(30).default(DEFAULT_RESULTS),
});
export type SearchOptions = z.input<typeof searchOptionsSchema>;
