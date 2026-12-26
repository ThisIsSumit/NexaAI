import { NOT_FOUND, type Citation } from "@nexa/shared";

/** How many passages the app gives the model. */
export const TOP = 8;

export interface Outcome {
  question: string;
  document: string;
  page: number;
  /** Position of the first passage from the expected page, starting at 1. Null when missing. */
  rank: number | null;
  /** The same, when searching both documents at once. */
  rankInWorkspace: number | null;
  answer: string;
  citations: Pick<Citation, "page">[];
}

const share = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);

export function score(outcomes: Outcome[]) {
  const within = (key: "rank" | "rankInWorkspace", limit: number) =>
    outcomes.filter(({ [key]: rank }) => rank !== null && rank <= limit).length;
  const citations = outcomes.flatMap(({ citations, page }) =>
    citations.map((citation) => citation.page === page),
  );
  const correct = citations.filter(Boolean).length;
  const answers = outcomes.filter(({ citations, page }) =>
    citations.some((citation) => citation.page === page),
  ).length;
  const total = outcomes.length;
  return {
    total,
    hits: within("rank", TOP),
    hitRate: share(within("rank", TOP), total),
    first: within("rank", 1),
    topThree: within("rank", 3),
    workspaceHits: within("rankInWorkspace", TOP),
    citations: citations.length,
    correctCitations: correct,
    citationAccuracy: share(correct, citations.length),
    answersWithCorrectCitation: answers,
    notFound: outcomes.filter(({ answer }) => answer === NOT_FOUND).length,
  };
}

/** The chance that 8 passages picked at random include one of the `wanted`. */
export function chanceOfHit(passages: number, wanted: number, picks = TOP) {
  let miss = 1;
  for (let i = 0; i < Math.min(picks, passages); i += 1)
    miss *= Math.max(0, passages - wanted - i) / (passages - i);
  return 1 - miss;
}
