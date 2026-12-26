"use client";

import { mayBecomeNotFound, NOT_FOUND, type Citation } from "@nexa/shared";
import { useMemo } from "react";
import { LogoMark } from "../logo";
import { Button } from "../ui/button";
import { Chip } from "../ui/chip";
import { cx } from "../ui/cx";
import { AnswerText, plainText } from "./answer-text";
import { CitationPill } from "./citation-pill";
import { CopyButton } from "./copy-button";
import { foundNothing, isBusy, readAnswer, type Turn } from "./turns";
import { useReveal } from "./use-reveal";

function ThinkingDots() {
  return (
    <div role="status" aria-label="Thinking" className="flex h-8 items-center gap-1.5">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          style={{ animationDelay: `${dot * 150}ms` }}
          className="size-1.5 animate-thinking rounded-full bg-accent-soft"
        />
      ))}
    </div>
  );
}

const notice = "rounded-[14px] border p-4 text-[14px]/[21px]";

interface AnswerProps {
  turn: Turn;
  /** False for answers that were already there when the page opened, so they do not animate. */
  live: boolean;
  latest: boolean;
  onAsk: (question: string) => void;
  /** The pill whose passage is shown in the document, in any answer. */
  activeId: string | null;
  onCite: (id: string, citation: Citation) => void;
}

export function Answer({ turn, live, latest, onAsk, activeId, onCite }: AnswerProps) {
  const { content, citations } = useMemo(() => readAnswer(turn), [turn]);
  const { shown, behind } = useReveal(content, live);
  const writing = turn.state === "streaming" || behind;
  const undecided = turn.state === "streaming" && mayBecomeNotFound(content);

  function body() {
    if (turn.state === "error")
      return (
        <div role="alert" className={cx(notice, "border-failed/35 bg-failed/8")}>
          <p>{turn.error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => onAsk(turn.question)}>
            Try again
          </Button>
        </div>
      );
    if (foundNothing(turn))
      return (
        <div
          className={cx(notice, "border-dashed border-border bg-surface", live && "animate-shake")}
        >
          <p className="font-semibold">{NOT_FOUND}</p>
          <p className="mt-1 text-muted">
            Nexa only answers from what you upload. Try other words, or ask about something this
            document covers.
          </p>
        </div>
      );
    if (turn.state === "thinking" || undecided || (writing && !shown)) return <ThinkingDots />;
    return (
      <>
        {content && (
          <AnswerText
            text={shown}
            caret={writing}
            renderMarker={(index) => {
              const citation = citations[index];
              if (!citation) return null;
              const id = `${turn.key}:${index}`;
              const tone = activeId === null ? "plain" : activeId === id ? "chosen" : "dimmed";
              return (
                <CitationPill
                  citation={citation}
                  tone={tone}
                  onChoose={() => onCite(id, citation)}
                />
              );
            }}
          />
        )}
        {!writing && (
          <>
            {turn.state === "stopped" && (
              <p className="mt-2 text-[13px] text-faint">
                {content ? "You stopped this answer." : "Stopped before an answer."}
              </p>
            )}
            {turn.state === "done" && citations.length === 0 && (
              <p className="mt-2 text-[13px] text-busy">
                This answer names no source, so check it against the document.
              </p>
            )}
            {content && (
              <div className="mt-3 max-md:hidden">
                <CopyButton text={plainText(content)} />
              </div>
            )}
            {latest && citations.length > 0 && (
              <p className="mt-2.5 text-[13px] tracking-[0.02em] text-faint md:hidden">
                Tap a number to see the source.
              </p>
            )}
            {latest && turn.followUps.length > 0 && (
              <ul
                aria-label="Suggested questions"
                className="mt-4 flex flex-col gap-2 max-md:flex-row max-md:flex-wrap"
              >
                {turn.followUps.map((question, index) => (
                  <li
                    key={question}
                    style={{ animationDelay: `${index * 45}ms` }}
                    className="flex animate-slide-up flex-col"
                  >
                    <Chip onClick={() => onAsk(question)}>{question}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <div className="mt-4 flex gap-2.5" aria-busy={isBusy(turn) || behind}>
      <LogoMark />
      <div className="min-w-0 flex-1">{body()}</div>
    </div>
  );
}
