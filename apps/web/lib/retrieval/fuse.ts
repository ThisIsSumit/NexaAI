/** Softens the lead of the very first ranks. 60 is the value from the original RRF paper. */
export const RRF_K = 60;

export interface Ranked<T> {
  item: T;
  /** The sum of 1 / (60 + rank) over the lists that contain the item. */
  score: number;
  /** The item's position in each list, starting at 1. Null where it is missing. */
  ranks: (number | null)[];
}

/** Merges ranked lists with Reciprocal Rank Fusion. An item found in several appears once. */
export function fuse<T extends { id: string }>(lists: T[][], limit: number): Ranked<T>[] {
  const merged = new Map<string, Ranked<T>>();
  lists.forEach((list, listIndex) => {
    list.forEach((item, position) => {
      const entry = merged.get(item.id) ?? { item, score: 0, ranks: lists.map(() => null) };
      if (entry.ranks[listIndex] !== null) return;
      entry.ranks[listIndex] = position + 1;
      entry.score += 1 / (RRF_K + position + 1);
      merged.set(item.id, entry);
    });
  });
  // The sort is stable, so ties keep the order of the lists.
  return [...merged.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
