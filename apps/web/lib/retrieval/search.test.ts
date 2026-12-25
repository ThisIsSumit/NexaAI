import { createHash } from "node:crypto";
import { createTestDatabase } from "@nexa/db/testing";
import { EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lease } from "./lease.fixture";
import { search as searchWith } from "./search";

/**
 * Stands in for the embedding model: each word adds one to a fixed position, so texts that share
 * words are close. It tests our SQL and ranking, not how well the real model understands a question.
 */
function embed(text: string) {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  for (const word of text.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
    const position = createHash("sha256").update(word).digest().readUInt32BE() % vector.length;
    vector[position]! += 1;
  }
  return vector;
}

const bbox = [{ page: 4, x: 0.1, y: 0.2, width: 0.8, height: 0.05 }];
const rows = lease.map(({ page, text }) => ({
  page,
  text,
  charStart: 10,
  charEnd: 10 + text.length,
  bbox: page === 4 ? bbox : null,
  tokenCount: 40,
  embedding: embed(text),
}));

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let workspaceId: string;
let leaseId: string;
const search = (question: string, options = {}, workspace = workspaceId) =>
  searchWith(workspace, question, options, {
    db: database.db,
    embedQuery: (text) => Promise.resolve(embed(text)),
  });

beforeAll(async () => {
  database = await createTestDatabase();
  workspaceId = (await database.createWorkspace("owner@example.com")).id;
  leaseId = await database.addDocument(workspaceId, "Lease.pdf", rows);
}, 60_000);

afterAll(() => database.client.close());

describe("search", () => {
  it.each([
    "How much notice must the tenant give to end the lease early?",
    "What is the early termination fee?",
    "early termination",
  ])("finds the page 4 answer in the top 3: %s", async (question) => {
    const top = (await search(question)).slice(0, 3);
    expect(top.map((result) => result.page)).toContain(4);
  });

  it("returns what a citation needs, once per chunk, best first", async () => {
    const results = await search("early termination");
    expect(results[0]).toEqual({
      id: expect.any(String) as string,
      documentId: leaseId,
      documentName: "Lease.pdf",
      page: 4,
      text: lease[4]!.text,
      charStart: 10,
      charEnd: 10 + lease[4]!.text.length,
      bbox,
      score: 2 / 61,
      vectorRank: 1,
      keywordRank: 1,
    });
    expect(new Set(results.map((result) => result.id)).size).toBe(results.length);
    const scores = results.map((result) => result.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("returns 8 results unless told otherwise", async () => {
    const { id } = await database.createWorkspace("many@example.com");
    await database.addDocument(id, "Long.pdf", [...rows, ...rows]);
    expect(await search("tenant", {}, id)).toHaveLength(8);
    expect(await search("tenant", { k: 3 }, id)).toHaveLength(3);
  });

  it("stays inside the workspace and the chosen documents", async () => {
    const other = await database.createWorkspace("other@example.com");
    const first = await database.addDocument(other.id, "A.pdf", rows);
    await database.addDocument(other.id, "B.pdf", rows);

    const mine = await search("early termination");
    expect(mine.every((result) => result.documentId === leaseId)).toBe(true);
    const one = await search("early termination", { documentIds: [first] }, other.id);
    expect(one).toHaveLength(lease.length);
    expect(one.every((result) => result.documentId === first)).toBe(true);
    expect(await search("early termination", { documentIds: [first] })).toEqual([]);
    expect(await search("early termination", { documentIds: [] })).toEqual([]);
  });

  it("rejects an empty question", async () => {
    await expect(search("   ")).rejects.toThrow("Enter a question.");
  });
});
