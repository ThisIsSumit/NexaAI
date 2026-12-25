import { z } from "zod";

/**
 * Upload pipeline states, in order. `uploaded` means the row exists but the file has not been
 * confirmed in storage. It becomes `parsing` as soon as the ingest job is queued. The upload screen groups them into three steps:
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

/** What the event stream sends, both over Redis and to the browser. */
export const documentEventSchema = z.object({
  status: documentStatusSchema,
  error: z.string().nullable(),
  pageCount: z.int().nullable(),
});
export type DocumentEvent = z.infer<typeof documentEventSchema>;

export const documentChannel = (documentId: string) => `nexa:document:${documentId}`;

export const isFinished = (status: DocumentStatus) => status === "ready" || status === "failed";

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
