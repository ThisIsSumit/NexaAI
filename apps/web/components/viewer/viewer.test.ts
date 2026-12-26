import { joinChunks } from "@nexa/shared";
import { describe, expect, it } from "vitest";
import { keepPlace, layOut, pageAt, PAGE_GAP, visiblePages, type PageSize } from "./layout";
import { strokeStyle } from "./passage";
import { overlap, toBlocks } from "./text-blocks";

const a4 = { width: 100, height: 140 };

describe("page layout", () => {
  const layout = layOut(new Array<PageSize>(500).fill(a4), 200);

  it("stacks pages with a gap, scaled to the width", () => {
    expect(layout.heights[0]).toBe(280);
    expect(layout.tops[2]).toBe(2 * (280 + PAGE_GAP));
    expect(layout.total).toBe(500 * 280 + 499 * PAGE_GAP);
  });

  it("draws only a few pages of a long document", () => {
    const { first, last, current } = visiblePages(layout, layout.tops[250]!, 600);
    expect(current).toBe(250);
    expect(first).toBeLessThan(250);
    expect(last - first).toBeLessThan(10);
    expect(visiblePages(layout, 0, 600).first).toBe(0);
    expect(visiblePages(layout, layout.total, 600).last).toBe(499);
  });

  it("keeps the reader's place when the width or page sizes change", () => {
    const narrow = layOut(new Array<PageSize>(500).fill(a4), 100);
    const top = keepPlace(layout, narrow, layout.tops[42]! + 140);
    expect(top).toBeCloseTo(narrow.tops[42]! + 70);
    expect(pageAt(narrow, top)).toBe(42);
  });
});

it("draws the lines of a passage one after the other, in 900 ms", () => {
  expect(strokeStyle(2, 3)).toEqual({ animationDuration: "300ms", animationDelay: "600ms" });
});

describe("stored text", () => {
  const text = "# Pets\n\nOne cat is allowed.\nDogs are not.\n\nEnd";
  const piece = (from: number, to: number) => ({ charStart: from, text: text.slice(from, to) });

  it("is rebuilt from overlapping chunks with the same offsets", () => {
    expect(joinChunks([piece(0, 20), piece(12, 34), piece(30, text.length)])).toBe(text);
    // The blank line between two chunks is not stored.
    expect(joinChunks([piece(0, 6), piece(8, text.length)])).toBe(text);
    expect(joinChunks([])).toBe("");
  });

  it("is split at blank lines only", () => {
    expect(toBlocks(text).map((block) => block.text)).toEqual([
      "# Pets",
      "One cat is allowed.\nDogs are not.",
      "End",
    ]);
    for (const block of toBlocks(text)) expect(text.startsWith(block.text, block.start)).toBe(true);
    expect(toBlocks(" \n\n ")).toEqual([]);
  });

  it("marks a passage across paragraphs", () => {
    const start = text.indexOf("Dogs");
    const end = text.length;
    const parts = toBlocks(text).flatMap((block) => {
      const part = overlap(block, start, end);
      return part ? [block.text.slice(part.from, part.to)] : [];
    });
    expect(parts).toEqual(["Dogs are not.", "End"]);
  });
});
