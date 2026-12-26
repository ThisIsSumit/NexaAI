import { NOT_FOUND, type Citation } from "@nexa/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Answer } from "./answer";
import { AnswerText, plainText } from "./answer-text";
import { locationOf } from "./citation-pill";
import { applyEvent, newTurn, toTurns, type Turn } from "./turns";
import { nextStop } from "./use-reveal";

const id = "7a0e1f0e-7f3b-4c59-9d0c-0d5f1c1f0a01";
const citation: Citation = {
  n: 1,
  chunkId: id,
  documentId: id,
  page: 4,
  section: "7.2",
  charStart: 0,
  charEnd: 10,
  bbox: null,
  quote: "Sixty days' written notice.",
};
const base = newTurn("k", "How long?");
const render = (turn: Partial<Turn>, activeId: string | null = null) =>
  renderToStaticMarkup(
    <Answer
      turn={{ ...base, ...turn }}
      live={false}
      latest
      onAsk={() => {}}
      activeId={activeId}
      onCite={() => {}}
    />,
  );

describe("Answer", () => {
  it("shows pills with their source, Copy and follow-ups", () => {
    const html = render({
      state: "done",
      answer: "**Sixty days** [1].",
      citations: [citation],
      followUps: ["Who may end it?"],
    });
    expect(html).toContain('aria-label="Show source 1"');
    expect(html).toContain("p. 4 · §7.2");
    expect(html).toContain("<strong>Sixty days</strong>");
    expect(html).toContain("Who may end it?");
    expect(html).toContain("Copy");
  });

  it("makes the active pill violet and mutes the others", () => {
    const turn = {
      state: "done" as const,
      answer: "One [1]. Two [1].",
      citations: [citation, citation],
    };
    const colours = (activeId: string | null) =>
      [...render(turn, activeId).matchAll(/<span class="[^"]*hover:bg-accent[^"]* (bg-\w+)"/g)].map(
        (match) => match[1],
      );
    expect(colours(null)).toEqual(["bg-accent", "bg-accent"]);
    expect(colours("k:1")).toEqual(["bg-cite", "bg-accent"]);
    expect(colours("other:0")).toEqual(["bg-cite", "bg-cite"]);
  });

  it("shows dots, the not-found card, the error card, and a warning without sources", () => {
    expect(render({})).toContain('aria-label="Thinking"');
    expect(render({ state: "streaming", answer: "This isn't in" })).toContain("Thinking");
    const missing = render({ state: "done", answer: NOT_FOUND, citations: [] });
    expect(missing).toContain("Nexa only answers from what you upload");
    expect(missing).not.toContain("Copy");
    expect(render({ state: "error", error: "Wait 3 minutes." })).toMatch(
      /role="alert".*Wait 3 minutes\..*Try again/s,
    );
    expect(render({ state: "done", answer: "Sixty.", citations: [] })).toContain("no source");
  });
});

it("renders lists, unfinished bold and unfinished markers, and never HTML", () => {
  const html = renderToStaticMarkup(
    <AnswerText text={"One\n- <b>two</b>\n- **three [1"} caret renderMarker={() => null} />,
  );
  expect(html).toContain("<li>&lt;b&gt;two&lt;/b&gt;</li>");
  expect(html).toContain("<strong>three</strong>");
  expect(html).toContain("animate-caret");
  expect(html).not.toContain("three [");
});

it("tells markers apart by position, across lines", () => {
  const html = renderToStaticMarkup(
    <AnswerText text={"One [1].\n- Two [1]"} caret={false} renderMarker={(i) => <i>{i}</i>} />,
  );
  expect(html).toMatch(/One <i>0<\/i>\..*Two <i>1<\/i>/s);
});

it("copies clean text", () => {
  expect(plainText("**Sixty days** [1][2].")).toBe("Sixty days.");
});

it("names only the parts of a location that are known", () => {
  expect(locationOf({ page: 4, section: null })).toBe("p. 4");
  expect(locationOf({ page: null, section: null })).toBe("");
});

it("pairs saved messages and applies streamed events", () => {
  const message = { citations: [], id: "a" };
  expect(
    toTurns([
      { ...message, role: "user", content: "Q" },
      { ...message, role: "assistant", content: "A" },
    ]),
  ).toMatchObject([{ question: "Q", answer: "A", state: "done" }]);
  const streaming = applyEvent(applyEvent(base, { type: "delta", text: "a " }), {
    type: "delta",
    text: "b",
  });
  expect(streaming).toMatchObject({ state: "streaming", answer: "a b" });
});

it("reveals one word at a time, and more when it falls behind", () => {
  expect(nextStop("one two three", 0)).toBe(3);
  expect(nextStop("one two three", 3)).toBe(7);
  expect(nextStop("word ".repeat(60).trim(), 0)).toBeGreaterThan(20);
});
