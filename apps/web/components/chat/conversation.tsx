"use client";

import type { Citation } from "@nexa/shared";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "../logo";
import { Answer } from "./answer";
import { Composer } from "./composer";
import type { ChatMessage } from "./turns";
import { useChat } from "./use-chat";

export interface ConversationProps {
  documentId: string;
  documentName: string;
  conversationId: string | null;
  messages: ChatMessage[];
  /** The pill whose passage is shown in the document. */
  activeId: string | null;
  onCite: (id: string, citation: Citation) => void;
}

/** How close to the end still counts as reading the end. */
const NEAR_END = 80;

export function Conversation({
  documentId,
  documentName,
  activeId,
  onCite,
  ...initial
}: ConversationProps) {
  const { turns, busy, send, stop } = useChat(documentId, initial);
  const [oldKeys] = useState(() => new Set(turns.map(({ key }) => key)));
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);

  // Follows the answer as it grows, unless the reader has scrolled up.
  useEffect(() => {
    if (!content.current) return;
    const observer = new ResizeObserver(() => {
      const element = scroller.current;
      if (element && following.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  function ask(question: string) {
    following.current = true;
    void send(question);
  }

  return (
    <>
      <div
        ref={scroller}
        onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
          following.current = scrollHeight - scrollTop - clientHeight < NEAR_END;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 max-md:px-[18px]"
      >
        <div ref={content} role="log" aria-label="Conversation" className="space-y-7">
          {turns.length === 0 && (
            <div className="flex gap-2.5">
              <LogoMark />
              <p className="mt-0.5 min-w-0 text-[15px]/[25.5px] tracking-[0.01em] wrap-anywhere text-muted">
                Ask anything about{" "}
                <span className="font-mono text-[13px] text-text">{documentName}</span>. Answers
                come only from this document, and show where they were found.
              </p>
            </div>
          )}
          {turns.map((turn, index) => (
            <section key={turn.key} aria-label={`Question ${index + 1}`}>
              <p className="ml-auto w-fit max-w-[331px] rounded-[14px] rounded-br-[4px] bg-bubble px-[15px] py-2.5 text-[14px]/[21.7px] tracking-[0.01em] wrap-anywhere whitespace-pre-wrap max-md:max-w-[299px] max-md:text-[15px]/[22.5px]">
                {turn.question}
              </p>
              <Answer
                turn={turn}
                live={!oldKeys.has(turn.key)}
                latest={index === turns.length - 1}
                onAsk={ask}
                activeId={activeId}
                onCite={onCite}
              />
            </section>
          ))}
        </div>
      </div>
      <Composer busy={busy} onSend={ask} onStop={stop} />
    </>
  );
}
