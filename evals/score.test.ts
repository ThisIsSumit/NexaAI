import { NOT_FOUND } from "@nexa/shared";
import { expect, it } from "vitest";
import { questions } from "./questions";
import { chanceOfHit, score, type Outcome } from "./score";

const outcome = (rank: number | null, pages: number[], answer = "Yes."): Outcome => ({
  question: "Q",
  document: "D",
  page: 4,
  rank,
  rankInWorkspace: rank && rank + 1,
  answer,
  citations: pages.map((page) => ({ page })),
});

it("counts hits, and citations of the expected page", () => {
  const result = score([
    outcome(1, [4, 4]),
    outcome(8, [4, 2]),
    outcome(9, [2]),
    outcome(null, [], NOT_FOUND),
  ]);
  expect(result).toMatchObject({
    total: 4,
    hits: 2,
    hitRate: 0.5,
    first: 1,
    topThree: 1,
    workspaceHits: 1,
    citations: 5,
    correctCitations: 3,
    citationAccuracy: 0.6,
    answersWithCorrectCitation: 2,
    notFound: 1,
  });
});

it("knows what picking at random would score", () => {
  expect(chanceOfHit(16, 1)).toBeCloseTo(0.5);
  expect(chanceOfHit(8, 1)).toBe(1);
  expect(chanceOfHit(4, 1)).toBe(1);
});

it("has 20 questions, 10 for each document", () => {
  expect(questions.filter(({ document }) => document === "lease")).toHaveLength(10);
  expect(questions.filter(({ document }) => document === "study")).toHaveLength(10);
});
