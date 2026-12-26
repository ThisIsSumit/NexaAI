import { describe, expect, it } from "vitest";
import { locate } from "./page-text";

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
