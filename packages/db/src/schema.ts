import {
  documentStatuses,
  EMBEDDING_DIMENSIONS,
  messageRoles,
  type ChunkBbox,
  type Citation,
} from "@nexa/shared";
import { sql, type SQL } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

const id = uuid("id").primaryKey().defaultRandom();
const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id,
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true, mode: "date" }),
  image: text("image"),
  createdAt,
});

/** Apart from `users`, so that loading a user never loads their password hash. */
export const passwords = pgTable("passwords", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  hash: text("hash").notNull(),
});

// Auth.js tables. The property names are fixed by its Drizzle adapter.

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<"oauth" | "oidc" | "email" | "webauthn">().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerAccountId] }),
    index("accounts_user_id_idx").on(table.userId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    sessionToken: text("session_token").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

// Workspace data. Folders and conversations carry the workspace. Everything else reaches it
// through them, so read these tables with forWorkspace().

export const workspaces = pgTable(
  "workspaces",
  {
    id,
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** The public demo. Anyone can read it, and nobody can change it through the app. */
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
  },
  (table) => [
    index("workspaces_owner_id_idx").on(table.ownerId),
    uniqueIndex("workspaces_one_demo")
      .on(table.isDemo)
      .where(sql`${table.isDemo}`),
  ],
);

/** Library groups, such as "Lease & housing". */
export const folders = pgTable(
  "folders",
  {
    id,
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt,
  },
  (table) => [index("folders_workspace_id_idx").on(table.workspaceId)],
);

export const documentStatus = pgEnum("document_status", documentStatuses);

export const documents = pgTable(
  "documents",
  {
    id,
    folderId: uuid("folder_id")
      .notNull()
      .references(() => folders.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    storageKey: text("storage_key").notNull().unique(),
    status: documentStatus("status").notNull().default("uploaded"),
    pageCount: integer("page_count"),
    error: text("error"),
    createdAt,
  },
  (table) => [
    index("documents_folder_id_idx").on(table.folderId),
    check("documents_size_bytes_positive", sql`${table.sizeBytes} > 0`),
  ],
);

/** Passages that answers cite. `embedding` stays null until the embedding step has run. */
export const chunks = pgTable(
  "chunks",
  {
    id,
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    /** Null for formats without pages, such as TXT and MD. */
    page: integer("page"),
    text: text("text").notNull(),
    /** Offsets into the text of `page`, or into the whole text when there are no pages. */
    charStart: integer("char_start").notNull(),
    charEnd: integer("char_end").notNull(),
    bbox: jsonb("bbox").$type<ChunkBbox>(),
    tokenCount: integer("token_count").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    tsv: tsvector("tsv")
      .notNull()
      .generatedAlwaysAs((): SQL => sql`to_tsvector('english', ${chunks.text})`),
  },
  (table) => [
    index("chunks_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
    index("chunks_tsv_idx").using("gin", table.tsv),
    index("chunks_document_id_idx").on(table.documentId),
    unique("chunks_document_id_ordinal_unique").on(table.documentId, table.ordinal),
    check("chunks_char_range", sql`${table.charEnd} > ${table.charStart}`),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id,
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /** Null when the conversation covers the whole workspace. */
    documentId: uuid("document_id").references(() => documents.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    createdAt,
  },
  (table) => [
    index("conversations_workspace_id_idx").on(table.workspaceId),
    index("conversations_document_id_idx").on(table.documentId),
  ],
);

export const messageRole = pgEnum("message_role", messageRoles);

export const messages = pgTable(
  "messages",
  {
    id,
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: messageRole("role").notNull(),
    content: text("content").notNull(),
    citations: jsonb("citations").$type<Citation[]>().notNull().default([]),
    createdAt,
  },
  (table) => [index("messages_conversation_id_idx").on(table.conversationId, table.createdAt)],
);
