import {
  isNotFound,
  NOT_FOUND,
  resolveCitations,
  type ChatEvent,
  type Citation,
  type MessageRole,
  type Source,
} from "@nexa/shared";
import { ModelError } from "./model";
import { buildPrompt, FollowUpSplitter, type Prompt } from "./prompt";

interface AnswerOptions {
  question: string;
  sources: Source[];
  history: { role: MessageRole; content: string }[];
  stream: (prompt: Prompt, signal: AbortSignal) => AsyncIterable<string>;
  send: (event: ChatEvent) => void;
  save: (content: string, citations: Citation[]) => Promise<unknown>;
  /** Aborted when the user presses Stop or leaves. The part written so far is still saved. */
  signal: AbortSignal;
}

/** Streams an answer, then saves it with the citations that point to real sources. */
export async function writeAnswer(options: AnswerOptions) {
  const { question, sources, history, stream, send, save, signal } = options;
  const splitter = new FollowUpSplitter();
  const push = (piece: string) => {
    const text = splitter.push(piece);
    if (text) send({ type: "delta", text });
  };

  if (sources.length === 0) {
    push(NOT_FOUND);
  } else {
    try {
      for await (const piece of stream(buildPrompt(question, sources, history), signal)) {
        if (signal.aborted) break;
        push(piece);
      }
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  const { answer, followUps } = splitter.finish();
  const notFound = isNotFound(answer);
  const { content, citations } = resolveCitations(notFound ? NOT_FOUND : answer, sources);
  if (!content) {
    if (signal.aborted) return;
    throw new ModelError("The answer service sent an empty answer. Please try again.");
  }
  await save(content, citations);
  send({ type: "done", followUps: notFound ? [] : followUps });
}
