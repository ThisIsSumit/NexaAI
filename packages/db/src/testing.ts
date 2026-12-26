import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "./client";
import { chunks, documents } from "./schema";
import { createUserWithWorkspace, getDefaultWorkspace } from "./users";
import { forWorkspace } from "./workspace";

type NewChunk = Omit<typeof chunks.$inferInsert, "documentId" | "ordinal">;

/** For tests only: the real migrations on an in-memory Postgres, so no services are needed. */
export async function createTestDatabase() {
  const client = new PGlite({ extensions: { vector } });
  const pglite = drizzle(client);
  await migrate(pglite, {
    migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)),
  });
  const db: Database = pglite;
  return {
    db,
    client,

    async createWorkspace(email: string) {
      const user = await createUserWithWorkspace(db, { email });
      const { id } = (await getDefaultWorkspace(db, user.id))!;
      return { id, data: forWorkspace(db, id) };
    },

    /** Adds a document with ready-made chunks, as the worker would. */
    async addDocument(workspaceId: string, name: string, rows: NewChunk[]) {
      const data = forWorkspace(db, workspaceId);
      const { id: folderId } = await data.getUploadFolder();
      const { id: documentId } = await data.createDocument({
        folderId,
        name,
        mime: "application/pdf",
        sizeBytes: 1,
        storageKey: crypto.randomUUID(),
      });
      if (rows.length > 0)
        await db
          .insert(chunks)
          .values(rows.map((row, ordinal) => ({ ...row, documentId, ordinal })));
      return documentId;
    },

    markReady: (documentId: string) =>
      db.update(documents).set({ status: "ready" }).where(eq(documents.id, documentId)),
  };
}
