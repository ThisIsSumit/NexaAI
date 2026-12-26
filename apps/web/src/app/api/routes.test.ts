import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { forWorkspace } from "@nexa/db";
import { createTestDatabase } from "@nexa/db/testing";
import { documentTypes, EMBEDDING_DIMENSIONS } from "@nexa/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Every route runs for real against an in-memory Postgres. Only the services around it are fake.

const fakes = vi.hoisted(() => ({
  context: vi.fn(),
  count: 1,
  start: new Uint8Array(),
  size: 10,
  enqueue: vi.fn(),
  remove: vi.fn(),
  read: vi.fn(),
  search: vi.fn(),
}));

vi.mock("@/lib/workspace", () => ({ getWorkspaceContext: fakes.context }));
vi.mock("@/auth", () => ({ handlers: {} }));
vi.mock("@/lib/queue", () => ({ enqueueIngest: fakes.enqueue }));
vi.mock("@/lib/document-events", () => ({ onDocumentEvent: () => Promise.resolve(() => {}) }));
vi.mock("@/lib/retrieval", () => ({
  search: fakes.search,
  RetrievalError: class extends Error {},
}));
vi.mock("@/lib/storage", () => ({
  createUploadUrl: () => Promise.resolve("https://storage.test/upload"),
  getUploadedSize: () => Promise.resolve(fakes.size),
  readStart: () => Promise.resolve(fakes.start),
  deleteObject: fakes.remove,
  readObject: fakes.read,
}));
vi.mock("@/lib/services", () => ({
  getRedis: () => ({
    multi: () => ({
      set: () => {},
      incr: () => {},
      ttl: () => {},
      exec: () =>
        Promise.resolve([
          [null, "OK"],
          [null, fakes.count],
          [null, 60],
        ]),
    }),
  }),
}));

const PDF = new TextEncoder().encode("%PDF-1.7");
type Handler = (request: Request, route: { params: Promise<{ id: string }> }) => Promise<Response>;

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let owner: Awaited<ReturnType<(typeof database)["createWorkspace"]>>;
let other: typeof owner;
let readyId: string;
let newId: string;

const as = (workspace: typeof owner | null, demo = false) =>
  fakes.context.mockResolvedValue(
    workspace && {
      user: { id: demo ? null : `user-of-${workspace.id}` },
      workspace,
      data: forWorkspace(database.db, workspace.id, { readOnly: demo }),
      demo,
    },
  );

async function newDocument(name: string) {
  const { id: folderId } = await owner.data.getUploadFolder();
  const { id } = await owner.data.createDocument({
    folderId,
    name,
    mime: documentTypes.pdf,
    sizeBytes: 10,
    storageKey: crypto.randomUUID(),
  });
  return id;
}

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  database = await createTestDatabase();
  owner = await database.createWorkspace("owner@example.com");
  other = await database.createWorkspace("other@example.com");
  const text = "Either party may end this lease with sixty days of notice.";
  readyId = await database.addDocument(owner.id, "Lease.pdf", [
    {
      page: 1,
      text,
      charStart: 0,
      charEnd: text.length,
      tokenCount: 12,
      embedding: new Array<number>(EMBEDDING_DIMENSIONS).fill(0.1),
    },
  ]);
  await database.markReady(readyId);
}, 60_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await database.client.close();
});

beforeEach(async () => {
  vi.clearAllMocks();
  Object.assign(fakes, { count: 1, start: PDF, size: 10 });
  fakes.search.mockResolvedValue([]);
  fakes.read.mockResolvedValue({
    ContentLength: 8,
    Body: { transformToWebStream: () => new Blob([PDF]).stream() },
  });
  newId = await newDocument("New.pdf");
});

interface Case {
  route: string;
  method: "GET" | "POST";
  /** The document the request names. */
  id?: () => string;
  query?: string;
  body?: () => unknown;
  /** What the owner gets. */
  ok: number;
  /** What a visitor of the demo gets, when the demo is the owner's workspace. */
  demo: number;
  /** What another user gets. Routes that name nothing only ever use the caller's own workspace. */
  stranger: number;
}

const cases: Case[] = [
  {
    route: "documents",
    method: "POST",
    body: () => ({ name: "A.pdf", sizeBytes: 10 }),
    ok: 201,
    demo: 403,
    stranger: 201,
  },
  {
    route: "documents/[id]/upload-url",
    method: "POST",
    id: () => newId,
    ok: 200,
    demo: 403,
    stranger: 404,
  },
  {
    route: "documents/[id]/complete",
    method: "POST",
    id: () => newId,
    ok: 202,
    demo: 403,
    stranger: 404,
  },
  {
    route: "documents/[id]/events",
    method: "GET",
    id: () => readyId,
    ok: 200,
    demo: 200,
    stranger: 404,
  },
  {
    route: "documents/[id]/file",
    method: "GET",
    id: () => readyId,
    ok: 200,
    demo: 200,
    stranger: 404,
  },
  {
    route: "documents/[id]/context",
    method: "GET",
    id: () => readyId,
    query: "?page=1&start=0&end=6",
    ok: 200,
    demo: 200,
    stranger: 404,
  },
  {
    route: "chat",
    method: "POST",
    body: () => ({ question: "How much notice?", documentId: readyId }),
    ok: 200,
    demo: 200,
    stranger: 404,
  },
  { route: "debug/search", method: "GET", query: "?q=notice", ok: 200, demo: 200, stranger: 200 },
];

/** These hold no workspace data. */
const PUBLIC = ["auth/[...nextauth]", "health"];

async function call({ route, method, id, query = "", body }: Case, init: RequestInit = {}) {
  const file = `./${route}/route.ts`;
  const handlers = (await import(/* @vite-ignore */ file)) as Record<string, Handler>;
  const request = new Request(`https://nexa.test/api/${route}${query}`, {
    method,
    body: body && JSON.stringify(body()),
    ...init,
  });
  const response = await handlers[method]!(request, {
    params: Promise.resolve({ id: id?.() ?? "" }),
  });
  const text = await response.text();
  return { status: response.status, text };
}

const find = (route: string) => cases.find((item) => item.route === route)!;

it("covers every route, so a new one cannot be added without a check", () => {
  const here = fileURLToPath(new URL(".", import.meta.url));
  const routes = globSync("**/route.ts", { cwd: here }).map((file) =>
    file.replaceAll("\\", "/").replace("/route.ts", ""),
  );
  expect(routes.sort()).toEqual([...cases.map(({ route }) => route), ...PUBLIC].sort());
});

describe.each(cases)("$method /api/$route", (item) => {
  it("works for the owner", async () => {
    as(owner);
    expect((await call(item)).status).toBe(item.ok);
  });

  it("refuses visitors who are not signed in", async () => {
    as(null);
    expect(await call(item)).toEqual({ status: 401, text: '{"error":"Unauthorized"}' });
  });

  it("shows another workspace nothing", async () => {
    as(other);
    const { status, text } = await call(item);
    expect(status).toBe(item.stranger);
    expect(text).not.toContain("sixty days");
    if (status === 404) expect(text).toBe('{"error":"Document not found"}');
    expect(fakes.enqueue).not.toHaveBeenCalled();
    expect(fakes.read).not.toHaveBeenCalled();
    for (const [workspaceId] of fakes.search.mock.calls) expect(workspaceId).toBe(other.id);
  });

  it("lets the demo read, but not change anything", async () => {
    as(owner, true);
    const before = await owner.data.listDocuments();
    expect((await call(item)).status).toBe(item.demo);
    expect(await owner.data.listDocuments()).toEqual(before);
    expect(await owner.data.listConversations()).toHaveLength(conversations);
    expect(fakes.enqueue).not.toHaveBeenCalled();
  });
});

/** The owner's own chat request above saves one. */
let conversations = 0;
beforeEach(async () => {
  conversations = (await owner.data.listConversations()).length;
});

it("keeps a conversation from being continued by someone else", async () => {
  const { id: conversationId } = await owner.data.createConversation({
    title: "Q",
    documentId: readyId,
  });
  const theirs = await database.addDocument(other.id, "Mine.pdf", []);
  await database.markReady(theirs);
  as(other);
  const body = () => ({ question: "Hi", documentId: theirs, conversationId });
  expect(await call({ ...find("chat"), body })).toEqual({
    status: 404,
    text: '{"error":"Conversation not found"}',
  });
});

describe("uploads", () => {
  it("deletes a file that is not what its name says, and never processes it", async () => {
    as(owner);
    fakes.start = new TextEncoder().encode("MZ a program");
    const { status, text } = await call(find("documents/[id]/complete"));
    expect(status).toBe(415);
    expect(text).toContain("isn't a PDF");
    expect(fakes.remove).toHaveBeenCalledOnce();
    expect(fakes.enqueue).not.toHaveBeenCalled();
    expect(await owner.data.getDocument(newId)).toMatchObject({ status: "uploaded" });
  });

  it("refuses files that are too large, of another type, or of another size than agreed", async () => {
    as(owner);
    const create = (name: string, sizeBytes: number) =>
      call({ ...find("documents"), body: () => ({ name, sizeBytes }) });
    expect((await create("A.pdf", 50 * 1024 * 1024 + 1)).status).toBe(400);
    expect((await create("A.exe", 10)).status).toBe(400);
    fakes.size = 11;
    expect((await call(find("documents/[id]/complete"))).status).toBe(409);
  });
});

it("refuses oversized and broken request bodies", async () => {
  as(owner);
  for (const route of ["documents", "chat"]) {
    expect((await call(find(route), { body: "x".repeat(16_001) })).status).toBe(413);
    expect((await call(find(route), { body: "{" })).status).toBe(400);
  }
});

it.each([
  ["documents", false],
  ["documents/[id]/complete", false],
  ["chat", false],
  ["chat", true],
] as const)("limits how often %s can be used (demo: %s)", async (route, demo) => {
  as(owner, demo);
  fakes.count = 10_000;
  expect((await call(find(route))).status).toBe(429);
  expect(fakes.enqueue).not.toHaveBeenCalled();
  expect(fakes.search).not.toHaveBeenCalled();
});
