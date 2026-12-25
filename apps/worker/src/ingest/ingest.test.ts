import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import {
  createUserWithWorkspace,
  forWorkspace,
  getDefaultWorkspace,
  type Database,
} from "@nexa/db";
import { EMBEDDING_DIMENSIONS, type DocumentEvent } from "@nexa/shared";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, expect, it } from "vitest";
import { ingestDocument, type IngestDeps } from "./ingest";

const client = new PGlite({ extensions: { vector } });
let db: Database;
let data: ReturnType<typeof forWorkspace>;

beforeAll(async () => {
  const pglite = drizzle(client);
  const migrations = new URL("../../../../packages/db/migrations", import.meta.url);
  await migrate(pglite, { migrationsFolder: fileURLToPath(migrations) });
  db = pglite;
  const user = await createUserWithWorkspace(db, { email: "worker@example.com" });
  data = forWorkspace(db, (await getDefaultWorkspace(db, user.id))!.id);
}, 60_000);

afterAll(() => client.close());

it("walks through every status, and replaces old chunks when run again", async () => {
  const folder = await data.getUploadFolder();
  const { id: documentId } = await data.createDocument({
    folderId: folder.id,
    name: "a.txt",
    mime: "text/plain",
    sizeBytes: 5,
    storageKey: "a",
  });

  let text = "One sentence here. ".repeat(400);
  const events: DocumentEvent[] = [];
  const deps: IngestDeps = {
    db,
    download: () => Promise.resolve(new TextEncoder().encode(text)),
    embed: (texts) =>
      Promise.resolve(texts.map(() => new Array<number>(EMBEDDING_DIMENSIONS).fill(0.5))),
    publish: (_id, event) => Promise.resolve(events.push(event)),
  };

  await ingestDocument({ documentId }, deps);
  expect(events.map((event) => event.status)).toEqual([
    "parsing",
    "chunking",
    "embedding",
    "ready",
  ]);
  const firstRun = await data.listChunks(documentId);
  expect(firstRun.length).toBeGreaterThan(1);

  await ingestDocument({ documentId }, deps);
  expect(await data.listChunks(documentId)).toHaveLength(firstRun.length);

  text = "Shorter now.";
  await ingestDocument({ documentId }, deps);
  expect((await data.listChunks(documentId)).map((chunk) => chunk.text)).toEqual(["Shorter now."]);

  // A failed run keeps the last complete set instead of half of a new one.
  const broken = { ...deps, embed: () => Promise.reject(new Error("down")) };
  await expect(ingestDocument({ documentId }, broken)).rejects.toThrow("down");
  expect(await data.listChunks(documentId)).toHaveLength(1);
});
