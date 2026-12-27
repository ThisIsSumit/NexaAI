import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import {
  createUserWithWorkspace,
  forWorkspace,
  getDefaultWorkspace,
  getDemoWorkspace,
} from "@nexa/db";
import { workspaces } from "@nexa/db/schema";
import { documentTypes } from "@nexa/shared";
import { eq } from "drizzle-orm";
import { ingestDocument } from "./ingest/ingest";
import { log } from "./log";
import { connectServices } from "./services";

/** The last one is the newest, so it is the one the demo opens with. */
const samples = [
  { folder: "Research", name: "Battery_Storage_Study.pdf" },
  { folder: "Lease & housing", name: "Lease_Agreement.pdf" },
];

/** Creates the public demo workspace. Safe to run again: it only adds what is missing. */
const { db, pool, s3, bucket, download, embed } = connectServices();

async function findOrCreateWorkspace() {
  const existing = await getDemoWorkspace(db);
  if (existing) return existing;
  // It has no password, and sign-up refuses .invalid addresses, so nobody can sign in as the owner.
  const owner = await createUserWithWorkspace(
    db,
    { email: "public-demo@nexa.invalid", name: "Demo" },
    "Demo",
  );
  const workspace = (await getDefaultWorkspace(db, owner.id))!;
  await db.update(workspaces).set({ isDemo: true }).where(eq(workspaces.id, workspace.id));
  return workspace;
}

try {
  const { id: workspaceId } = await findOrCreateWorkspace();
  const data = forWorkspace(db, workspaceId);
  for (const { folder: folderName, name } of samples) {
    let document = (await data.listDocuments()).find((item) => item.name === name);
    if (document?.status === "ready") {
      log.info({ name }, "sample already there");
      continue;
    }
    if (!document) {
      const file = await readFile(new URL(`../../../evals/fixtures/${name}`, import.meta.url));
      const folder =
        (await data.listFolders()).find((item) => item.name === folderName) ??
        (await data.createFolder(folderName));
      const storageKey = `${workspaceId}/${randomUUID()}`;
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: storageKey,
          Body: file,
          ContentType: documentTypes.pdf,
        }),
      );
      document = await data.createDocument({
        folderId: folder.id,
        name,
        mime: documentTypes.pdf,
        sizeBytes: file.length,
        storageKey,
      });
    }
    await ingestDocument(
      { documentId: document.id },
      { db, download, embed, publish: () => Promise.resolve() },
    );
    log.info({ name }, "sample added");
  }
} finally {
  await pool.end();
}
