import { describe, expect, it } from "vitest";
import type { Source } from "./chat";
import { isNotFound, mayBecomeNotFound, NOT_FOUND } from "./chat";
import { resolveCitations, splitSentences, withoutMarkers } from "./citations";
import { citationSchema } from "./conversations";

const id = "7a0e1f0e-7f3b-4c59-9d0c-0d5f1c1f0a01";
const line = (y: number) => ({ page: 4, x: 0.1, y, width: 0.8, height: 0.02 });
const source = (text: string, extra: Partial<Source> = {}): Source => ({
  id,
  documentId: id,
  documentName: "Lease.pdf",
  page: 4,
  text,
  charStart: 100,
  charEnd: 100 + text.length,
  bbox: null,
  ...extra,
});

const termination = source(
  [
    "7. Termination",
    "7.1 The tenant shall pay rent on or before the fifth day of each month.",
    "7.2 Either party may end this lease with sixty (60) days' written",
    "notice to the other.",
    "7.3 Notice must be delivered by email or registered post.",
  ].join("\n"),
  { bbox: [line(0.1), line(0.2), line(0.3), line(0.33), line(0.4)] },
);
const deposit = source("9.1 The landlord may keep one month's rent from the deposit.");

describe("resolveCitations", () => {
  it("quotes the sentence behind the claim, with its place in the document", () => {
    const { citations } = resolveCitations(
      "Either party can end the lease with **60 days' written notice** [1].",
      [termination],
    );
    expect(citations).toHaveLength(1);
    const [citation] = citations;
    expect(citationSchema.parse(citation)).toEqual(citation);
    expect(citation).toMatchObject({
      n: 1,
      page: 4,
      section: "7.2",
      quote:
        "7.2 Either party may end this lease with sixty (60) days' written notice to the other.",
      bbox: [line(0.3), line(0.33)],
    });
    const { charStart, charEnd, quote } = citation!;
    const copied = termination.text.slice(charStart - 100, charEnd - 100);
    expect(copied.replace(/\s+/g, " ")).toBe(quote);
  });

  it("drops numbers that are not sources, and keeps the rest", () => {
    const { content, citations } = resolveCitations(
      "Notice is sixty days [1][7]. The deposit is at risk [2, 9]. Invented [0] [12].",
      [termination, deposit],
    );
    expect(content).toBe("Notice is sixty days [1]. The deposit is at risk [2]. Invented.");
    expect(citations.map(({ n, section }) => [n, section])).toEqual([
      [1, "7.2"],
      [2, "9.1"],
    ]);
  });

  it("gives each marker its own quote, even when they share a source", () => {
    const { citations } = resolveCitations("Give sixty days [1]. Send it by post [1].", [
      termination,
    ]);
    expect(citations.map(({ n, section }) => [n, section])).toEqual([
      [1, "7.2"],
      [1, "7.3"],
    ]);
  });

  it("copes with no sources at all", () => {
    expect(resolveCitations("Hello [1].", [])).toEqual({ content: "Hello.", citations: [] });
  });

  it("leaves out what the document does not have", () => {
    const note = source("Bring the 30 day form. It is blue.", { page: null });
    expect(resolveCitations("The colour is blue [1].", [note]).citations[0]).toMatchObject({
      page: null,
      section: null,
      bbox: null,
      quote: "It is blue.",
    });
  });
});

it("splits sentences without cutting clause numbers off", () => {
  const { text } = termination;
  expect(splitSentences(text).map(({ start, end }) => text.slice(start, end).slice(0, 8))).toEqual([
    "7. Termi",
    "7.1 The ",
    "7.2 Eith",
    "7.3 Noti",
  ]);
});

it("removes markers", () => {
  expect(withoutMarkers("Sixty days [1], in writing [2, 3].")).toBe("Sixty days, in writing.");
});

it("recognises the not-found reply, also while it is being written", () => {
  expect(isNotFound("**This isn’t in your documents**\n")).toBe(true);
  expect(isNotFound(`${NOT_FOUND} But rent is due monthly.`)).toBe(false);
  expect(mayBecomeNotFound("This isn't")).toBe(true);
  expect(mayBecomeNotFound("This is")).toBe(true);
  expect(mayBecomeNotFound("This lease")).toBe(false);
});
