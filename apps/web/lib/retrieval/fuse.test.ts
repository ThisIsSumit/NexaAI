import { expect, it } from "vitest";
import { fuse } from "./fuse";

const list = (...ids: string[]) => ids.map((id) => ({ id }));

it("adds 1 / (60 + rank) from each list and drops duplicates", () => {
  const results = fuse([list("a", "b", "c"), list("c", "d")], 10);
  expect(results.map(({ item, score, ranks }) => [item.id, score, ranks])).toEqual([
    ["c", 1 / 63 + 1 / 61, [3, 1]],
    ["a", 1 / 61, [1, null]],
    ["b", 1 / 62, [2, null]],
    ["d", 1 / 62, [null, 2]],
  ]);
});

it("keeps only the best results", () => {
  expect(fuse([list("a", "b"), list("b", "a", "c")], 1)).toHaveLength(1);
  expect(fuse([[], []], 8)).toEqual([]);
});
