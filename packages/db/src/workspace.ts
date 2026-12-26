import {
  and,
  asc,
  cosineDistance,
  desc,
  eq,
  exists,
  getTableColumns,
  inArray,
  isNotNull,
  sql,
} from "drizzle-orm";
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

/** Something tried to change a workspace that was opened for reading only. */
export class ReadOnlyError extends Error {
  constructor() {
    super("This workspace is read-only");
    this.name = "ReadOnlyError";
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

interface SearchScope {
  /** Leave out to search the whole workspace. An empty list finds nothing. */
  documentIds?: string[];
  limit: number;
}

const foundChunkColumns = {
  id: chunks.id,
  documentId: chunks.documentId,
  documentName: documents.name,
  page: chunks.page,
  text: chunks.text,
  charStart: chunks.charStart,
  charEnd: chunks.charEnd,
  bbox: chunks.bbox,
};

/**
 * The only way for the web app to read or write workspace data. Every query here filters by
 * `workspaceId`, which must come from the session and never from the request.
 */
export function forWorkspace(
  db: Database,
  workspaceId: string,
  { readOnly = false }: { readOnly?: boolean } = {},
) {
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

  /** Wraps every function that changes something. */
  const write =
    <A extends unknown[], R>(change: (...args: A) => Promise<R>) =>
    (...args: A): Promise<R> =>
      readOnly ? Promise.reject(new ReadOnlyError()) : change(...args);

  return {
    listFolders: () => db.select().from(folders).where(inWorkspace).orderBy(asc(folders.name)),

    createFolder: write(async (name: string) => {
      const [folder] = await db.insert(folders).values({ workspaceId, name }).returning();
      return folder!;
    }),

    /** Where uploads go when no folder is chosen: the oldest folder, created if there is none. */
    getUploadFolder: write(() =>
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
    ),

    listDocuments: () =>
      db
        .select(getTableColumns(documents))
        .from(documents)
        .innerJoin(folders, eq(folders.id, documents.folderId))
        .where(inWorkspace)
        .orderBy(asc(documents.name)),

    getDocument,

    createDocument: write(async ({ folderId, name, mime, sizeBytes, storageKey }: NewDocument) => {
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
    }),

    /** Claims a new or failed document for processing. Null means someone else already did. */
    startIngest: write(async (documentId: string) => {
      if (!(await getDocument(documentId))) throw new NotFoundError("Document");
      const [claimed] = await db
        .update(documents)
        .set({ status: "parsing", error: null })
        .where(and(eq(documents.id, documentId), inArray(documents.status, ["uploaded", "failed"])))
        .returning();
      return claimed ?? null;
    }),

    failDocument: write(async (documentId: string, error: string) => {
      if (!(await getDocument(documentId))) throw new NotFoundError("Document");
      await db
        .update(documents)
        .set({ status: "failed", error })
        .where(eq(documents.id, documentId));
    }),

    /** All chunks of a document, or only those of one page. */
    listChunks: (documentId: string, page?: number) => {
      const { embedding: _embedding, tsv: _tsv, ...columns } = getTableColumns(chunks);
      return db
        .select(columns)
        .from(chunks)
        .innerJoin(documents, eq(documents.id, chunks.documentId))
        .innerJoin(folders, eq(folders.id, documents.folderId))
        .where(
          and(
            inWorkspace,
            eq(chunks.documentId, documentId),
            page === undefined ? undefined : eq(chunks.page, page),
          ),
        )
        .orderBy(asc(chunks.ordinal));
    },

    /** The chunks closest in meaning, best first. */
    searchByVector: (embedding: number[], { documentIds, limit }: SearchScope) =>
      db.transaction(async (tx) => {
        // The index covers every workspace and filters afterwards. This keeps it looking until
        // enough chunks pass the filter, instead of stopping at the nearest 40 overall. It is the
        // default from pgvector 1.0, but off in the older versions some hosts run.
        await tx.execute(sql`set local hnsw.iterative_scan = strict_order`);
        return tx
          .select(foundChunkColumns)
          .from(chunks)
          .innerJoin(documents, eq(documents.id, chunks.documentId))
          .innerJoin(folders, eq(folders.id, documents.folderId))
          .where(
            and(
              inWorkspace,
              isNotNull(chunks.embedding),
              documentIds && inArray(chunks.documentId, documentIds),
            ),
          )
          .orderBy(cosineDistance(chunks.embedding, embedding))
          .limit(limit);
      }),

    /** The chunks that contain the words of the question, best first. */
    searchByKeyword(question: string, { documentIds, limit }: SearchScope) {
      const query = sql`websearch_to_tsquery('english', ${question})`;
      return db
        .select(foundChunkColumns)
        .from(chunks)
        .innerJoin(documents, eq(documents.id, chunks.documentId))
        .innerJoin(folders, eq(folders.id, documents.folderId))
        .where(
          and(
            inWorkspace,
            sql`${chunks.tsv} @@ ${query}`,
            documentIds && inArray(chunks.documentId, documentIds),
          ),
        )
        .orderBy(
          desc(sql`ts_rank(${chunks.tsv}, ${query})`),
          asc(chunks.documentId),
          asc(chunks.ordinal),
        )
        .limit(limit);
    },

    listConversations: () =>
      db
        .select()
        .from(conversations)
        .where(eq(conversations.workspaceId, workspaceId))
        .orderBy(desc(conversations.createdAt)),

    getConversation,

    /** The conversation to reopen with a document: the newest one that has messages. */
    async getLatestConversation(documentId: string) {
      const [conversation] = await db
        .select(getTableColumns(conversations))
        .from(conversations)
        .where(
          and(
            eq(conversations.workspaceId, workspaceId),
            eq(conversations.documentId, documentId),
            exists(
              db
                .select({ id: messages.id })
                .from(messages)
                .where(eq(messages.conversationId, conversations.id)),
            ),
          ),
        )
        .orderBy(desc(conversations.createdAt))
        .limit(1);
      return conversation ?? null;
    },

    createConversation: write(
      async ({ title, documentId }: { title: string; documentId?: string }) => {
        if (documentId && !(await getDocument(documentId))) throw new NotFoundError("Document");
        const [conversation] = await db
          .insert(conversations)
          .values({ workspaceId, title, documentId })
          .returning();
        return conversation!;
      },
    ),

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

    createMessage: write(async ({ conversationId, role, content, citations }: NewMessage) => {
      if (!(await getConversation(conversationId))) throw new NotFoundError("Conversation");
      const [message] = await db
        .insert(messages)
        .values({ conversationId, role, content, citations })
        .returning();
      return message!;
    }),
  };
}

export type WorkspaceData = ReturnType<typeof forWorkspace>;
export type FoundChunk = Awaited<ReturnType<WorkspaceData["searchByKeyword"]>>[number];
