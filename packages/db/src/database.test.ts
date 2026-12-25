import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "./client";
import { chunks, users, workspaces } from "./schema";
import { createAuthAdapter, createUserWithWorkspace, getDefaultWorkspace } from "./users";
import { forWorkspace, NotFoundError } from "./workspace";

// Runs the real migrations on an in-memory Postgres, so no services are needed.
const client = new PGlite({ extensions: { vector } });
let db: Database;

beforeAll(async () => {
  const pglite = drizzle(client);
  await migrate(pglite, {
    migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)),
  });
  db = pglite;
}, 60_000);

afterAll(() => client.close());

async function newWorkspace(email: string) {
  const user = await createUserWithWorkspace(db, { email });
  const workspace = await getDefaultWorkspace(db, user.id);
  return forWorkspace(db, workspace!.id);
}

const file = { name: "Lease.pdf", mime: "application/pdf", sizeBytes: 10 };

describe("first sign-in", () => {
  it("creates one default workspace through the Auth.js adapter", async () => {
    const user = await createAuthAdapter(db).createUser({ email: "new@example.com" });
    const owned = await db.select().from(workspaces).where(eq(workspaces.ownerId, user.id));
    expect(owned.map((workspace) => workspace.name)).toEqual(["My workspace"]);
  });

  it("leaves no user behind when the workspace cannot be created", async () => {
    const email = "broken@example.com";
    const noName = null as unknown as string;
    await expect(createUserWithWorkspace(db, { email }, noName)).rejects.toThrow();
    expect(await db.select().from(users).where(eq(users.email, email))).toEqual([]);
  });
});

describe("forWorkspace", () => {
  it("hides one workspace's data from another, for reads and writes", async () => {
    const alice = await newWorkspace("alice@example.com");
    const bob = await newWorkspace("bob@example.com");

    const folder = await alice.createFolder("Lease");
    const document = await alice.createDocument({ ...file, folderId: folder.id, storageKey: "a" });
    await db.insert(chunks).values({
      documentId: document.id,
      ordinal: 0,
      text: "Sixty days written notice",
      charStart: 0,
      charEnd: 25,
      tokenCount: 4,
    });
    const conversation = await alice.createConversation({ title: "Q", documentId: document.id });
    await alice.createMessage({ conversationId: conversation.id, role: "user", content: "Hi" });

    // Alice sees everything she created.
    expect(await alice.listFolders()).toHaveLength(1);
    expect(await alice.listDocuments()).toHaveLength(1);
    expect(await alice.getDocument(document.id)).toMatchObject({ status: "uploaded" });
    expect(await alice.listChunks(document.id)).toHaveLength(1);
    expect(await alice.listConversations()).toHaveLength(1);
    expect(await alice.listMessages(conversation.id)).toHaveLength(1);

    // Bob sees none of it, even with the exact ids.
    expect(await bob.listFolders()).toEqual([]);
    expect(await bob.listDocuments()).toEqual([]);
    expect(await bob.getDocument(document.id)).toBeNull();
    expect(await bob.listChunks(document.id)).toEqual([]);
    expect(await bob.listConversations()).toEqual([]);
    expect(await bob.getConversation(conversation.id)).toBeNull();
    expect(await bob.listMessages(conversation.id)).toEqual([]);

    // Bob cannot attach anything to it either.
    await expect(
      bob.createDocument({ ...file, folderId: folder.id, storageKey: "b" }),
    ).rejects.toThrow(NotFoundError);
    await expect(bob.createConversation({ title: "Q", documentId: document.id })).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      bob.createMessage({ conversationId: conversation.id, role: "user", content: "Hi" }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("uploads", () => {
  it("creates one upload folder, then reuses it", async () => {
    const dave = await newWorkspace("dave@example.com");
    const [first, second] = [await dave.getUploadFolder(), await dave.getUploadFolder()];
    expect(second.id).toBe(first.id);
    expect(await dave.listFolders()).toHaveLength(1);
  });

  it("claims a document for processing once, and only in its own workspace", async () => {
    const erin = await newWorkspace("erin@example.com");
    const frank = await newWorkspace("frank@example.com");
    const { id: folderId } = await erin.getUploadFolder();
    const { id } = await erin.createDocument({ ...file, folderId, storageKey: "e" });

    await expect(frank.startIngest(id)).rejects.toThrow(NotFoundError);
    await expect(frank.failDocument(id, "x")).rejects.toThrow(NotFoundError);
    expect(await erin.startIngest(id)).toMatchObject({ status: "parsing" });
    expect(await erin.startIngest(id)).toBeNull();

    await erin.failDocument(id, "Broken");
    expect(await erin.startIngest(id)).toMatchObject({ status: "parsing", error: null });
  });
});

describe("chunks", () => {
  it("fills tsv from the text and stores vectors of the model's size", async () => {
    const carol = await newWorkspace("carol@example.com");
    const folder = await carol.createFolder("F");
    const document = await carol.createDocument({ ...file, folderId: folder.id, storageKey: "c" });
    const row = {
      documentId: document.id,
      text: "Either party may terminate",
      charStart: 0,
      charEnd: 26,
      tokenCount: 4,
    };
    const embedding = Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0.1);
    await db.insert(chunks).values({ ...row, ordinal: 0, embedding });

    const found = await db
      .select({ id: chunks.id })
      .from(chunks)
      .where(sql`${chunks.tsv} @@ to_tsquery('english', 'terminating')`);
    expect(found).toHaveLength(1);
    await expect(
      db.insert(chunks).values({ ...row, ordinal: 1, embedding: [1, 2, 3] }),
    ).rejects.toThrow();
  });

  it("has the requested indexes", async () => {
    const { rows } = await client.query<{ indexdef: string }>(
      "select indexdef from pg_indexes where tablename = 'chunks'",
    );
    const definitions = rows.map((row) => row.indexdef).join("\n");
    expect(definitions).toContain("USING hnsw (embedding vector_cosine_ops)");
    expect(definitions).toContain("USING gin (tsv)");
    expect(definitions).toContain("USING btree (document_id)");
  });
});
