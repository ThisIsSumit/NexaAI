import { and, asc, desc, eq, getTableColumns, inArray } from "drizzle-orm";
import type { Database } from "./client";
import { chunks, conversations, documents, folders, messages, workspaces } from "./schema";

export const DEFAULT_FOLDER_NAME = "My documents";

/** A row is missing, or belongs to another workspace. Callers cannot tell which. */
export class NotFoundError extends Error {
  constructor(entity: string) {
    super(`${entity} not found`);
    this.name = "NotFoundError";
  }
}

type NewDocument = Pick<
  typeof documents.$inferInsert,
  "folderId" | "name" | "mime" | "sizeBytes" | "storageKey"
>;
type NewMessage = Pick<
  typeof messages.$inferInsert,
  "conversationId" | "role" | "content" | "citations"
>;

/**
 * The only way for the web app to read or write workspace data. Every query here filters by
 * `workspaceId`, which must come from the session and never from the request.
 */
export function forWorkspace(db: Database, workspaceId: string) {
  const inWorkspace = eq(folders.workspaceId, workspaceId);

  async function getDocument(documentId: string) {
    const [document] = await db
      .select(getTableColumns(documents))
      .from(documents)
      .innerJoin(folders, eq(folders.id, documents.folderId))
      .where(and(inWorkspace, eq(documents.id, documentId)));
    return document ?? null;
  }

  async function getConversation(conversationId: string) {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.workspaceId, workspaceId), eq(conversations.id, conversationId)));
    return conversation ?? null;
  }

  return {
    listFolders: () => db.select().from(folders).where(inWorkspace).orderBy(asc(folders.name)),

    async createFolder(name: string) {
      const [folder] = await db.insert(folders).values({ workspaceId, name }).returning();
      return folder!;
    },

    /** Where uploads go when no folder is chosen: the oldest folder, created if there is none. */
    getUploadFolder: () =>
      db.transaction(async (tx) => {
        // The lock stops files dropped together from each creating a folder.
        await tx
          .select({ id: workspaces.id })
          .from(workspaces)
          .where(eq(workspaces.id, workspaceId))
          .for("update");
        const [existing] = await tx
          .select()
          .from(folders)
          .where(inWorkspace)
          .orderBy(asc(folders.createdAt), asc(folders.id))
          .limit(1);
        if (existing) return existing;
        const [created] = await tx
          .insert(folders)
          .values({ workspaceId, name: DEFAULT_FOLDER_NAME })
          .returning();
        return created!;
      }),

    listDocuments: () =>
      db
        .select(getTableColumns(documents))
        .from(documents)
        .innerJoin(folders, eq(folders.id, documents.folderId))
        .where(inWorkspace)
        .orderBy(asc(documents.name)),

    getDocument,

    async createDocument({ folderId, name, mime, sizeBytes, storageKey }: NewDocument) {
      const [folder] = await db
        .select({ id: folders.id })
        .from(folders)
        .where(and(inWorkspace, eq(folders.id, folderId)));
      if (!folder) throw new NotFoundError("Folder");
      const [document] = await db
        .insert(documents)
        .values({ folderId, name, mime, sizeBytes, storageKey })
        .returning();
      return document!;
    },

    /** Claims a new or failed document for processing. Null means someone else already did. */
    async startIngest(documentId: string) {
      if (!(await getDocument(documentId))) throw new NotFoundError("Document");
      const [claimed] = await db
        .update(documents)
        .set({ status: "parsing", error: null })
        .where(and(eq(documents.id, documentId), inArray(documents.status, ["uploaded", "failed"])))
        .returning();
      return claimed ?? null;
    },

    async failDocument(documentId: string, error: string) {
      if (!(await getDocument(documentId))) throw new NotFoundError("Document");
      await db
        .update(documents)
        .set({ status: "failed", error })
        .where(eq(documents.id, documentId));
    },

    listChunks: (documentId: string) => {
      const { embedding: _embedding, tsv: _tsv, ...columns } = getTableColumns(chunks);
      return db
        .select(columns)
        .from(chunks)
        .innerJoin(documents, eq(documents.id, chunks.documentId))
        .innerJoin(folders, eq(folders.id, documents.folderId))
        .where(and(inWorkspace, eq(chunks.documentId, documentId)))
        .orderBy(asc(chunks.ordinal));
    },

    listConversations: () =>
      db
        .select()
        .from(conversations)
        .where(eq(conversations.workspaceId, workspaceId))
        .orderBy(desc(conversations.createdAt)),

    getConversation,

    async createConversation({ title, documentId }: { title: string; documentId?: string }) {
      if (documentId && !(await getDocument(documentId))) throw new NotFoundError("Document");
      const [conversation] = await db
        .insert(conversations)
        .values({ workspaceId, title, documentId })
        .returning();
      return conversation!;
    },

    listMessages: (conversationId: string) =>
      db
        .select(getTableColumns(messages))
        .from(messages)
        .innerJoin(conversations, eq(conversations.id, messages.conversationId))
        .where(
          and(
            eq(conversations.workspaceId, workspaceId),
            eq(messages.conversationId, conversationId),
          ),
        )
        .orderBy(asc(messages.createdAt)),

    async createMessage({ conversationId, role, content, citations }: NewMessage) {
      if (!(await getConversation(conversationId))) throw new NotFoundError("Conversation");
      const [message] = await db
        .insert(messages)
        .values({ conversationId, role, content, citations })
        .returning();
      return message!;
    },
  };
}

export type WorkspaceData = ReturnType<typeof forWorkspace>;
