import {
  isNotFound,
  resolveCitations,
  type ChatEvent,
  type Citation,
  type MessageRole,
  type Source,
} from "@nexa/shared";

export type TurnState = "thinking" | "streaming" | "done" | "stopped" | "error";

/** A question and its answer. */
export interface Turn {
  key: string;
  question: string;
  answer: string;
  state: TurnState;
  /** The passages the model was given. Empty for answers loaded from the database. */
  sources: Source[];
  /** Set for answers loaded from the database. Live ones are worked out from `sources`. */
  citations?: Citation[];
  followUps: string[];
  error?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  citations: Citation[];
}

export const newTurn = (key: string, question: string): Turn => ({
  key,
  question,
  answer: "",
  state: "thinking",
  sources: [],
  followUps: [],
});

/** Pairs up saved messages. */
export function toTurns(messages: ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  for (const { id, role, content, citations } of messages) {
    if (role === "user") turns.push({ ...newTurn(id, content), state: "stopped" });
    const last = turns.at(-1);
    if (role === "assistant" && last)
      turns[turns.length - 1] = { ...last, answer: content, citations, state: "done" };
  }
  return turns;
}

export function applyEvent(turn: Turn, event: ChatEvent): Turn {
  switch (event.type) {
    case "start":
      return { ...turn, sources: event.sources };
    case "delta":
      return { ...turn, state: "streaming", answer: turn.answer + event.text };
    case "done":
      return { ...turn, state: "done", followUps: event.followUps };
    case "error":
      return { ...turn, state: "error", error: event.message };
  }
}

/** The text to show, and what its markers point to. */
export function readAnswer({ answer, sources, citations }: Turn) {
  return citations ? { content: answer, citations } : resolveCitations(answer, sources);
}

export const isBusy = (turn: Turn | undefined) =>
  turn?.state === "thinking" || turn?.state === "streaming";

export const foundNothing = (turn: Turn) => turn.state === "done" && isNotFound(turn.answer);
