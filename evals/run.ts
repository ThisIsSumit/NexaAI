import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { createTestDatabase } from "@nexa/db/testing";
import {
  chatEnvSchema,
  documentTypes,
  embeddingEnvSchema,
  parseEnv,
  requestEmbeddings,
  type Citation,
} from "@nexa/shared";
import { search } from "../apps/web/lib/retrieval/search";
import { writeAnswer } from "../apps/web/src/lib/chat/answer";
import { ModelError, streamGemini } from "../apps/web/src/lib/chat/model";
import { embedDocuments } from "../apps/worker/src/ingest/embed";
import { ingestDocument } from "../apps/worker/src/ingest/ingest";
import { RateLimiter } from "../apps/worker/src/ingest/rate-limit";
import { documents, questions } from "./questions";
import { chanceOfHit, score, TOP, type Outcome } from "./score";

// Runs the app's own parsing, chunking, search, prompt and citation code, with the real models.
// The database is in memory, so nothing but the two API keys is needed.

const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
const embedding = parseEnv(embeddingEnvSchema, process.env);
const chat = parseEnv(chatEnvSchema, process.env);
if (!embedding.EMBEDDING_API_KEY || !chat.LLM_API_KEY)
  throw new Error("Set EMBEDDING_API_KEY and LLM_API_KEY in .env first.");

/** Gemini's free tier allows few requests a minute. */
const PAUSE_MS = 5_000;
const service = {
  url: embedding.EMBEDDING_API_URL,
  apiKey: embedding.EMBEDDING_API_KEY,
  model: embedding.EMBEDDING_MODEL,
};
const limiter = new RateLimiter(
  embedding.EMBEDDING_REQUESTS_PER_MINUTE,
  embedding.EMBEDDING_TOKENS_PER_MINUTE,
);

/** Vectors only depend on the text and the model, so later runs can reuse them. */
async function cached(kind: string, texts: string[], embed: () => Promise<number[][]>) {
  const hash = createHash("sha256")
    .update(JSON.stringify([kind, service.model, texts]))
    .digest("hex");
  const file = new URL(`.cache/${hash.slice(0, 24)}.json`, import.meta.url);
  if (existsSync(file)) return JSON.parse(await readFile(file, "utf8")) as number[][];
  const vectors = await embed();
  await mkdir(new URL(".cache/", import.meta.url), { recursive: true });
  await writeFile(file, JSON.stringify(vectors));
  return vectors;
}

const database = await createTestDatabase();
const { id: workspaceId, data } = await database.createWorkspace("evals@example.com");
const { id: folderId } = await data.getUploadFolder();
const ids = {} as Record<keyof typeof documents, string>;
const passages = {} as Record<keyof typeof documents, { page: number | null }[]>;
for (const key of ["lease", "study"] as const) {
  const file = await readFile(new URL(`fixtures/${documents[key]}`, import.meta.url));
  const { id } = await data.createDocument({
    folderId,
    name: documents[key],
    mime: documentTypes.pdf,
    sizeBytes: file.length,
    storageKey: key,
  });
  await ingestDocument(
    { documentId: id },
    {
      db: database.db,
      download: () => Promise.resolve(new Uint8Array(file)),
      embed: (texts) =>
        cached("document", texts, () => embedDocuments(texts, { ...service, limiter })),
      publish: () => Promise.resolve(),
    },
  );
  ids[key] = id;
  passages[key] = await data.listChunks(id);
  console.log(`${documents[key]}: ${passages[key].length} passages`);
}

// All questions go in one request, because the free tier allows three requests a minute.
const texts = questions.map(({ question }) => question);
const vectors = await cached("query", texts, async () => {
  await limiter.acquire(1_000);
  return requestEmbeddings(texts, "query", service, 60_000);
});
const deps = {
  db: database.db,
  embedQuery: (question: string) => Promise.resolve(vectors[texts.indexOf(question)]!),
};

const outcomes: Outcome[] = [];
for (const { document, question, page } of questions) {
  const documentIds = [ids[document]];
  // The app asks for 8. More are fetched only to report how far off a miss was.
  const [ranked, everywhere, sources] = await Promise.all([
    search(workspaceId, question, { documentIds, k: 30 }, deps),
    search(workspaceId, question, { k: 30 }, deps),
    search(workspaceId, question, { documentIds }, deps),
  ]);
  const rankOf = (results: typeof ranked) => {
    const index = results.findIndex(
      (result) => result.documentId === ids[document] && result.page === page,
    );
    return index === -1 ? null : index + 1;
  };

  let saved: { answer: string; citations: Citation[] } | undefined;
  for (let attempt = 1; !saved; attempt += 1) {
    try {
      await writeAnswer({
        question,
        sources,
        history: [],
        stream: (prompt, signal) =>
          streamGemini(
            prompt,
            { url: chat.CHAT_API_URL, apiKey: chat.LLM_API_KEY, model: chat.CHAT_MODEL },
            signal,
          ),
        send: () => {},
        save: (answer, citations) => Promise.resolve((saved = { answer, citations })),
        signal: new AbortController().signal,
      });
    } catch (error) {
      if (!(error instanceof ModelError) || attempt === 4) throw error;
      console.log(`  ${error.message} Waiting 30 seconds.`);
      await sleep(30_000);
    }
  }
  const outcome: Outcome = {
    question,
    document: documents[document],
    page,
    rank: rankOf(ranked),
    rankInWorkspace: rankOf(everywhere),
    ...saved,
  };
  outcomes.push(outcome);
  const cited = outcome.citations.map((citation) => citation.page).join(", ") || "none";
  console.log(`p. ${page}, rank ${outcome.rank ?? "-"}, cited ${cited}: ${question}`);
  await sleep(PAUSE_MS);
}
await database.client.close();

const result = score(outcomes);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const of = (part: number, whole: number) => `${percent(part / whole)} (${part} of ${whole})`;
const chance =
  questions.reduce((sum, { document, page }) => {
    const all = passages[document];
    return sum + chanceOfHit(all.length, all.filter((passage) => passage.page === page).length);
  }, 0) / questions.length;
const total = passages.lease.length + passages.study.length;
const cell = (text: string) => text.replaceAll("|", "\\|").replace(/\s+/g, " ");

const report = `# Eval results

Run on ${new Date().toISOString().slice(0, 10)} with \`pnpm eval\`. Embeddings: \`${service.model}\`. Answers: \`${chat.CHAT_MODEL}\`.

| Measure | Result |
| --- | --- |
| **Retrieval hit rate**: the expected page is in the top ${TOP} passages | **${of(result.hits, result.total)}** |
| Expected page ranked first | ${of(result.first, result.total)} |
| Expected page in the top 3 | ${of(result.topThree, result.total)} |
| Hit rate when both documents are searched together | ${of(result.workspaceHits, result.total)} |
| **Citation accuracy**: citations that point to the expected page | **${of(result.correctCitations, result.citations)}** |
| Answers with at least one citation of the expected page | ${of(result.answersWithCorrectCitation, result.total)} |
| Questions answered with "This isn't in your documents." | ${result.notFound} of ${result.total} |

## How to read this

- There are ${result.total} questions about two PDFs in \`evals/fixtures\`: a ${passages.lease.at(-1)!.page}-page lease (${passages.lease.length} passages) and a ${passages.study.at(-1)!.page}-page study (${passages.study.length} passages). Both were written for this project, and so were the questions, so real documents may score differently.
- The documents are short. Picking ${TOP} passages at random would already reach a hit rate of ${percent(chance)}, so the ranks say more than the hit rate. Searching both documents means choosing ${TOP} from ${total}.
- Each question has one expected page. A citation of another page counts as wrong, even when that page supports the answer too.
- Answers vary a little from run to run. Retrieval does not.

## Every question

| Question | Document | Expected page | Rank | Pages cited | Answer |
| --- | --- | --- | --- | --- | --- |
${outcomes
  .map(
    ({ question, document, page, rank, citations, answer }) =>
      `| ${cell(question)} | ${document.replace(".pdf", "")} | ${page} | ${rank ?? "not found"} | ${
        [...new Set(citations.map((citation) => citation.page))].join(", ") || "none"
      } | ${cell(answer)} |`,
  )
  .join("\n")}
`;
await writeFile(new URL("results.md", import.meta.url), report);
console.log(result);
