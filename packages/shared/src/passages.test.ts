import { describe, expect, it } from "vitest";
import { passageRangeSchema, surroundings } from "./passages";

const page = `7. Termination
7.1 The tenant shall pay rent on or before the
fifth day of each month.
7.2 Either party may end this lease with sixty (60) days'
written notice to the other.
7.3 Notice must be delivered by email.`;

const around = (quote: string, text = page) => {
  const start = text.indexOf(quote);
  return surroundings(text, start, start + quote.length);
};

describe("surroundings", () => {
  it("gives the whole clause on either side, without line breaks", () => {
    expect(
      around(
        "7.2 Either party may end this lease with sixty (60) days'\nwritten notice to the other.",
      ),
    ).toEqual({
      before: "7.1 The tenant shall pay rent on or before the fifth day of each month.",
      after: "7.3 Notice must be delivered by email.",
    });
  });

  it("is empty at the edges of a page", () => {
    expect(around("One line.", "One line.")).toEqual({ before: "", after: "" });
  });

  it("continues a sentence that the quote was cut from", () => {
    expect(around("before the\nfifth").before).toBe("7.1 The tenant shall pay rent on or");
    expect(around("before the\nfifth").after).toBe("day of each month.");
  });

  it("cuts long sentences on the far side", () => {
    const long = `${"early ".repeat(60)}end. Quote here. Start${" later".repeat(60)}.`;
    const { before, after } = around("Quote here.", long);
    expect(before).toMatch(/^…early .*end\.$/);
    expect(after).toMatch(/^Start .*later…$/);
    expect(before.length).toBeLessThan(205);
    expect(after.length).toBeLessThan(205);
  });
});

it("rejects ranges that make no sense", () => {
  expect(passageRangeSchema.parse({ page: "4", start: "0", end: "9" })).toEqual({
    page: 4,
    start: 0,
    end: 9,
  });
  for (const bad of [
    { start: "9", end: "9" },
    { start: "-1", end: "9" },
    { start: "a", end: "9" },
    { page: "0", start: "0", end: "9" },
  ])
    expect(passageRangeSchema.safeParse(bad).success).toBe(false);
});
