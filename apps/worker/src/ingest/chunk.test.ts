import { describe, expect, it } from "vitest";
import { CHUNK_TOKENS, chunkPages, locate, OVERLAP_TOKENS } from "./chunk";
import { countTokens } from "./tokens";

const sentence = (i: number) => `Clause ${i} says the tenant must give written notice in time. `;
const longText = Array.from({ length: 200 }, (_, i) => sentence(i)).join("");
const page = (number: number | null, text: string) => ({ page: number, text, spans: [] });

describe("chunkPages", () => {
  const chunks = chunkPages([page(1, longText), page(2, "Short last page.")]);

  it("keeps chunks near the target size, with exact offsets", () => {
    expect(chunks.length).toBeGreaterThan(4);
    for (const chunk of chunks) {
      expect(chunk.tokenCount).toBeLessThanOrEqual(CHUNK_TOKENS + 5);
      expect(chunk.tokenCount).toBe(countTokens(chunk.text));
      const source = chunk.page === 1 ? longText : "Short last page.";
      expect(source.slice(chunk.charStart, chunk.charEnd)).toBe(chunk.text);
    }
    expect(chunks.map((chunk) => chunk.ordinal)).toEqual(chunks.map((_, i) => i));
  });

  it("overlaps by about 80 tokens and leaves no gap", () => {
    const first = chunks.filter((chunk) => chunk.page === 1);
    for (let i = 1; i < first.length; i += 1) {
      const shared = longText.slice(first[i]!.charStart, first[i - 1]!.charEnd);
      expect(countTokens(shared)).toBeGreaterThan(OVERLAP_TOKENS - 15);
      expect(countTokens(shared)).toBeLessThanOrEqual(OVERLAP_TOKENS + 5);
    }
    expect(first.at(-1)!.charEnd).toBe(longText.trimEnd().length);
  });

  it("ends chunks at sentences and never crosses a page", () => {
    expect(chunks[0]!.text.endsWith(".")).toBe(true);
    expect(chunks.at(-1)).toMatchObject({ page: 2, text: "Short last page." });
  });

  it("copes with text without spaces, emoji, control tokens and blank pages", () => {
    const text = "知识".repeat(2_000) + "😀".repeat(300) + " <|endoftext|>";
    const result = chunkPages([page(null, "  \n "), page(null, text)]);
    expect(result.every((chunk) => chunk.tokenCount <= CHUNK_TOKENS + 20)).toBe(true);
    expect(result.some((chunk) => /\p{Surrogate}/u.test(chunk.text))).toBe(false);
    expect(result.at(-1)!.text).toContain("<|endoftext|>");
  });
});

describe("locate", () => {
  const line = (start: number, x: number, y: number) => ({
    start,
    end: start + 10,
    x,
    y,
    width: 0.2,
    height: 0.02,
  });

  it("joins one line, separates lines, and trims partly covered text", () => {
    const rects = locate([line(0, 0.1, 0.1), line(10, 0.3, 0.1), line(20, 0.1, 0.2)], 5, 25);
    expect(rects).toHaveLength(2);
    expect(rects[0]!.x).toBeCloseTo(0.2);
    expect(rects[0]!.width).toBeCloseTo(0.3);
    expect(rects[1]!.width).toBeCloseTo(0.1);
  });
});
