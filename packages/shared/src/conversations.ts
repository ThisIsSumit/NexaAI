import { z } from "zod";

export const messageRoles = ["user", "assistant"] as const;
export const messageRoleSchema = z.enum(messageRoles);
export type MessageRole = z.infer<typeof messageRoleSchema>;

/** Links a numbered marker in an answer to the retrieved chunk that supports it. */
export const citationSchema = z.object({
  number: z.int().positive(),
  chunkId: z.uuid(),
  documentId: z.uuid(),
  page: z.int().positive().nullable(),
});
export type Citation = z.infer<typeof citationSchema>;
