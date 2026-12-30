import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { confirmEmail, saveCode, takeCode } from "./codes";
import { checkPassword, createSession, setPassword, signUp } from "./passwords";
import { chunks, passwords, sessions, users, workspaces } from "./schema";
import { createTestDatabase } from "./testing";
import {
  createAuthAdapter,
  createUserWithWorkspace,
  getDefaultWorkspace,
  getDemoWorkspace,
} from "./users";
import { forWorkspace, NotFoundError } from "./workspace";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: (typeof database)["db"];

beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
}, 60_000);

afterAll(() => database.client.close());

const newWorkspace = async (email: string) => (await database.createWorkspace(email)).data;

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

// Hashing is slow on purpose, and slower while other tests run.
describe("passwords", { timeout: 30_000 }, () => {
  const email = "pw@example.com";

  it("creates an account that only its password opens", async () => {
    const id = await signUp(db, email, "correct horse");
    expect(await getDefaultWorkspace(db, id!)).toMatchObject({ name: "My workspace" });
    expect(await checkPassword(db, email, "correct horse")).toEqual({ id, verified: false });
    expect(await checkPassword(db, email, "wrong horse")).toBeNull();
    expect(await checkPassword(db, "nobody@example.com", "correct horse")).toBeNull();
    const [stored] = await db.select().from(passwords).where(eq(passwords.userId, id!));
    expect(stored!.hash).toMatch(/^scrypt\$/);
    expect(stored!.hash).not.toContain("correct horse");
  });

  it("does not let sign-up take over an account, with or without a password", async () => {
    expect(await signUp(db, email, "attacker1")).toBeNull();
    expect(await checkPassword(db, email, "attacker1")).toBeNull();
    await createUserWithWorkspace(db, { email: "link@example.com" });
    expect(await signUp(db, "link@example.com", "attacker1")).toBeNull();
    expect(await checkPassword(db, "link@example.com", "attacker1")).toBeNull();
  });

  it("creates one account when two people sign up with the same address at once", async () => {
    const both = ["first pass", "second pass"].map((pass) => signUp(db, "race@example.com", pass));
    expect((await Promise.all(both)).filter(Boolean)).toHaveLength(1);
  });

  it("lets the operator reset a password, which confirms the address and ends sessions", async () => {
    const { id } = (await checkPassword(db, email, "correct horse"))!;
    await createSession(db, id);
    const read = () => db.select().from(users).where(eq(users.id, id));
    expect((await read())[0]!.emailVerified).toBeNull();
    await setPassword(db, email, "new password");
    expect((await read())[0]!.emailVerified).toBeInstanceOf(Date);
    expect(await db.select().from(sessions).where(eq(sessions.userId, id))).toEqual([]);
    expect(await checkPassword(db, email, "correct horse")).toBeNull();
    expect(await checkPassword(db, email, "new password")).toEqual({ id, verified: true });
  });

  it("lets the operator create an account", async () => {
    await setPassword(db, "ops@example.com", "new password");
    const account = await checkPassword(db, "ops@example.com", "new password");
    expect(await getDefaultWorkspace(db, account!.id)).not.toBeNull();
  });
});

describe("emailed codes", () => {
  const later = () => new Date(Date.now() + 60_000);

  it("work once, and only the newest one", async () => {
    await saveCode(db, "verify:a@example.com", "old", later());
    await saveCode(db, "verify:a@example.com", "new", later());
    expect(await takeCode(db, "verify:a@example.com", "old")).toBe(false);
    expect(await takeCode(db, "reset:a@example.com", "new")).toBe(false);
    expect(await takeCode(db, "verify:a@example.com", "new")).toBe(true);
    expect(await takeCode(db, "verify:a@example.com", "new")).toBe(false);
  });

  it("stop working when they expire", async () => {
    await saveCode(db, "verify:b@example.com", "late", new Date(Date.now() - 1_000));
    expect(await takeCode(db, "verify:b@example.com", "late")).toBe(false);
  });

  it("confirm only an account that exists", async () => {
    const { id } = await createUserWithWorkspace(db, { email: "confirm@example.com" });
    expect(await confirmEmail(db, "confirm@example.com")).toBe(id);
    expect(await confirmEmail(db, "nobody@example.com")).toBeNull();
  });
});

describe("forWorkspace", () => {
  it("hides one workspace's data from another, for reads and writes", async () => {
    const alice = await newWorkspace("alice@example.com");
    const bob = await newWorkspace("bob@example.com");

    const embedding = new Array<number>(EMBEDDING_DIMENSIONS).fill(0.1);
    const folder = await alice.createFolder("Lease");
    const document = await alice.createDocument({ ...file, folderId: folder.id, storageKey: "a" });
    await db.insert(chunks).values({
      documentId: document.id,
      ordinal: 0,
      text: "Sixty days written notice",
      charStart: 0,
      charEnd: 25,
      tokenCount: 4,
      embedding,
    });
    const conversation = await alice.createConversation({ title: "Q", documentId: document.id });
    await alice.createMessage({ conversationId: conversation.id, role: "user", content: "Hi" });

    const inDocument = { documentIds: [document.id], limit: 5 };

    // Alice sees everything she created.
    expect(await alice.listFolders()).toHaveLength(1);
    expect(await alice.listDocuments()).toHaveLength(1);
    expect(await alice.getDocument(document.id)).toMatchObject({ status: "uploaded" });
    expect(await alice.listChunks(document.id)).toHaveLength(1);
    expect(await alice.searchByVector(embedding, inDocument)).toHaveLength(1);
    expect(await alice.searchByKeyword("written notice", inDocument)).toHaveLength(1);
    expect(await alice.listConversations()).toHaveLength(1);
    expect(await alice.getLatestConversation(document.id)).toEqual(conversation);
    expect(await alice.listMessages(conversation.id)).toHaveLength(1);

    // Bob sees none of it, even with the exact ids.
    expect(await bob.listFolders()).toEqual([]);
    expect(await bob.listDocuments()).toEqual([]);
    expect(await bob.getDocument(document.id)).toBeNull();
    expect(await bob.listChunks(document.id)).toEqual([]);
    for (const scope of [{ limit: 5 }, inDocument]) {
      expect(await bob.searchByVector(embedding, scope)).toEqual([]);
      expect(await bob.searchByKeyword("written notice", scope)).toEqual([]);
    }
    expect(await bob.listConversations()).toEqual([]);
    expect(await bob.getConversation(conversation.id)).toBeNull();
    expect(await bob.getLatestConversation(document.id)).toBeNull();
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
    const { rows } = await database.client.query<{ indexdef: string }>(
      "select indexdef from pg_indexes where tablename = 'chunks'",
    );
    const definitions = rows.map((row) => row.indexdef).join("\n");
    expect(definitions).toContain("USING hnsw (embedding vector_cosine_ops)");
    expect(definitions).toContain("USING gin (tsv)");
    expect(definitions).toContain("USING btree (document_id)");
  });
});

describe("the demo workspace", () => {
  it("can be read, but not changed", async () => {
    const owner = await database.createWorkspace("demo@example.com");
    expect(await getDemoWorkspace(db)).toBeNull();
    await db.update(workspaces).set({ isDemo: true }).where(eq(workspaces.id, owner.id));
    expect(await getDemoWorkspace(db)).toMatchObject({ id: owner.id });

    const { id: folderId } = await owner.data.getUploadFolder();
    const { id: documentId } = await owner.data.createDocument({
      ...file,
      folderId,
      storageKey: "demo",
    });
    const { id: conversationId } = await owner.data.createConversation({ title: "Q", documentId });

    const demo = forWorkspace(db, owner.id, { readOnly: true });
    expect(await demo.listDocuments()).toHaveLength(1);
    const changes = [
      demo.createFolder("F"),
      demo.getUploadFolder(),
      demo.createDocument({ ...file, folderId, storageKey: "x" }),
      demo.startIngest(documentId),
      demo.failDocument(documentId, "x"),
      demo.createConversation({ title: "Q" }),
      demo.createMessage({ conversationId, role: "user", content: "Hi" }),
    ];
    for (const change of await Promise.allSettled(changes))
      expect(change).toMatchObject({ status: "rejected", reason: { name: "ReadOnlyError" } });
    expect(await demo.getDocument(documentId)).toMatchObject({ status: "uploaded" });
  });

  it("is the only one", async () => {
    const second = await database.createWorkspace("second@example.com");
    await expect(
      db.update(workspaces).set({ isDemo: true }).where(eq(workspaces.id, second.id)),
    ).rejects.toThrow();
  });
});
