import { z } from "zod";

/**
 * Upload pipeline states, in order. The upload screen groups them into three steps:
 * Reading (uploaded, parsing), Chunking (chunking, embedding) and Ready.
 */
export const documentStatuses = [
  "uploaded",
  "parsing",
  "chunking",
  "embedding",
  "ready",
  "failed",
] as const;
export const documentStatusSchema = z.enum(documentStatuses);
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

/** Rectangles to highlight on a page, as fractions of its width and height from the top left. */
export const chunkBboxSchema = z.array(
  z.object({
    page: z.int().positive(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().min(0).max(1),
    height: z.number().min(0).max(1),
  }),
);
export type ChunkBbox = z.infer<typeof chunkBboxSchema>;
