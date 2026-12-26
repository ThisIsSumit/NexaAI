import type { Database } from "@nexa/db";
import { chunks, documents } from "@nexa/db/schema";
import {
  documentMimeSchema,
  ingestJobSchema,
  matchesType,
  wrongTypeMessage,
  type DocumentEvent,
} from "@nexa/shared";
import { eq } from "drizzle-orm";
import { chunkPages } from "./chunk";
import { IngestError } from "./errors";
import { parseDocument } from "./parse";

const INSERT_BATCH = 100;

export interface IngestDeps {
  db: Database;
  download: (storageKey: string) => Promise<Uint8Array>;
  embed: (texts: string[]) => Promise<number[][]>;
  publish: (documentId: string, event: DocumentEvent) => Promise<unknown>;
}

type Patch = Partial<Pick<typeof documents.$inferInsert, "status" | "error" | "pageCount">>;

/** Saves first, then publishes, so a listener that reads the row is never behind the event. */
async function update(
  { db, publish }: Omit<IngestDeps, "download" | "embed">,
  id: string,
  set: Patch,
) {
  const [row] = await db.update(documents).set(set).where(eq(documents.id, id)).returning({
    status: documents.status,
    error: documents.error,
    pageCount: documents.pageCount,
  });
  if (!row) throw new IngestError("This document was deleted.");
  await publish(id, row);
}

export async function ingestDocument(data: unknown, deps: IngestDeps) {
  const { documentId } = ingestJobSchema.parse(data);
  const { db } = deps;
  const [document] = await db.select().from(documents).where(eq(documents.id, documentId));
  if (!document) throw new IngestError("This document was deleted.");

  await update(deps, documentId, { status: "parsing", error: null });
  const file = await deps.download(document.storageKey);
  // Checked on upload too, but the upload link stays valid for a while after that.
  const mime = documentMimeSchema.parse(document.mime);
  if (!matchesType(mime, file)) throw new IngestError(wrongTypeMessage(mime));
  const { pages, pageCount } = await parseDocument(mime, file);

  await update(deps, documentId, { status: "chunking", pageCount });
  const pieces = chunkPages(pages);

  await update(deps, documentId, { status: "embedding" });
  const embeddings = await deps.embed(pieces.map((piece) => piece.text));

  // Replaces any chunks from an earlier run. In one transaction, so a crash cannot leave a mix.
  await db.transaction(async (tx) => {
    await tx.delete(chunks).where(eq(chunks.documentId, documentId));
    const rows = pieces.map((piece, i) => ({ ...piece, documentId, embedding: embeddings[i] }));
    for (let start = 0; start < rows.length; start += INSERT_BATCH)
      await tx.insert(chunks).values(rows.slice(start, start + INSERT_BATCH));
  });
  await update(deps, documentId, { status: "ready" });
  return { chunks: pieces.length };
}

export async function markFailed(
  deps: Pick<IngestDeps, "db" | "publish">,
  documentId: string,
  error: string,
) {
  await update(deps, documentId, { status: "failed", error });
}
