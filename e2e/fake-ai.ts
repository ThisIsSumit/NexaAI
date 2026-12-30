import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { EMBEDDING_DIMENSIONS, splitSentences } from "@nexa/shared";
import { AI_PORT } from "./env";

// Stands in for Voyage, Gemini and Brevo, so the tests are free, fast and always answer the same. It
// speaks their protocols, and the app does not know the difference.

const wordsOf = (text: string) => text.toLowerCase().match(/[a-z]{4,}/g) ?? [];

/** Texts that share words get vectors that are close. */
function embed(text: string) {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0.001);
  for (const word of wordsOf(text))
    vector[createHash("sha256").update(word).digest().readUInt32BE() % vector.length]! += 1;
  return vector;
}

/** Quotes the sentence that shares the most words with the question, and cites its source. */
function answer(prompt: string) {
  const [sources = "", question = ""] = prompt.split("\n\nQuestion: ");
  const asked = new Set(wordsOf(question));
  let best = { score: 0, text: "This isn't in your documents." };
  for (const [, n, text = ""] of sources.matchAll(
    /^\[(\d+)\] .*\n([\s\S]*?)(?=\n\n\[\d+\] |$(?![\s\S]))/gm,
  ))
    for (const { start, end } of splitSentences(text)) {
      const sentence = text.slice(start, end).replace(/\s+/g, " ").replace(/\.$/, "");
      const score = new Set(wordsOf(sentence).filter((word) => asked.has(word))).size;
      if (score > best.score) best = { score, text: `${sentence} [${n}].` };
    }
  return `${best.text}\nFOLLOW-UPS:\nWhen is rent due?\nAre pets allowed?\nWho repairs the heating?`;
}

/** The newest code emailed to each address. */
const codes = new Map<string, string>();

createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    if (request.method === "GET") {
      const email = new URL(request.url!, "http://localhost").searchParams.get("codeFor");
      return response.end(email ? (codes.get(email) ?? "") : "ok");
    }
    const body = JSON.parse(Buffer.concat(chunks).toString()) as {
      input: string[];
      contents: { parts: { text: string }[] }[];
      to: { email: string }[];
      textContent: string;
    };
    if (request.url === "/v3/smtp/email") {
      codes.set(body.to[0]!.email, /\b\d{6}\b/.exec(body.textContent)![0]);
      response.statusCode = 201;
      return response.end(JSON.stringify({ messageId: "test" }));
    }
    if (request.url === "/v1/embeddings") {
      const data = body.input.map((text, index) => ({ index, embedding: embed(text) }));
      response.setHeader("Content-Type", "application/json");
      return response.end(JSON.stringify({ data }));
    }
    response.setHeader("Content-Type", "text/event-stream");
    for (const piece of answer(body.contents.at(-1)!.parts[0]!.text).match(/[\s\S]{1,12}/g) ?? [])
      response.write(
        `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: piece }] } }] })}\n\n`,
      );
    response.end();
  });
}).listen(AI_PORT, "127.0.0.1");
