"use client";

import { chatEventSchema, type ChatRequest } from "@nexa/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { readEvents } from "@/lib/sse";
import { applyEvent, isBusy, newTurn, toTurns, type ChatMessage, type Turn } from "./turns";

const OFFLINE = "Couldn't reach Nexa. Check your connection and try again.";
const errorSchema = z.object({ error: z.string() });

export function useChat(
  documentId: string,
  initial: { conversationId: string | null; messages: ChatMessage[] },
) {
  const [turns, setTurns] = useState(() => toTurns(initial.messages));
  const conversationId = useRef(initial.conversationId);
  const request = useRef<AbortController | null>(null);

  const stop = useCallback(() => request.current?.abort(), []);
  useEffect(() => stop, [stop]);

  async function send(question: string) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const key = crypto.randomUUID();
    const change = (update: (turn: Turn) => Turn) =>
      setTurns((all) => all.map((turn) => (turn.key === key ? update(turn) : turn)));
    const fail = (message: string) =>
      change((turn) => ({ ...turn, state: "error", error: message }));
    // A new try replaces the failed one before it.
    setTurns((all) => [...all.filter(({ state }) => state !== "error"), newTurn(key, question)]);

    try {
      const body: ChatRequest = {
        question,
        documentId,
        conversationId: conversationId.current ?? undefined,
      };
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const problem = errorSchema.safeParse(await response.json().catch(() => null));
        fail(problem.success ? problem.data.error : "Something went wrong. Please try again.");
        return;
      }
      for await (const data of readEvents(response.body)) {
        const event = chatEventSchema.parse(JSON.parse(data));
        if (event.type === "start") conversationId.current = event.conversationId;
        change((turn) => applyEvent(turn, event));
      }
      // The server always ends with "done" or "error", so anything else is a lost connection.
      change((turn) => (isBusy(turn) ? { ...turn, state: "error", error: OFFLINE } : turn));
    } catch {
      if (controller.signal.aborted) change((turn) => ({ ...turn, state: "stopped" }));
      else fail(OFFLINE);
    } finally {
      request.current = null;
    }
  }

  return { turns, busy: isBusy(turns.at(-1)), send, stop };
}
