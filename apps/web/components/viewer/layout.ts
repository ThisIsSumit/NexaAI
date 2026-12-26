export const PAGE_GAP = 20;

export interface PageSize {
  width: number;
  height: number;
}

export interface PageLayout {
  width: number;
  tops: number[];
  heights: number[];
  total: number;
}

/** Works out where every page goes, so only the visible ones need to be drawn. */
export function layOut(sizes: PageSize[], width: number): PageLayout {
  const heights = sizes.map((size) => (width * size.height) / size.width);
  let total = 0;
  const tops = heights.map((height) => {
    const top = total;
    total += height + PAGE_GAP;
    return top;
  });
  return { width, tops, heights, total: Math.max(0, total - PAGE_GAP) };
}

/** The index of the page at a scroll position. */
export function pageAt({ tops }: PageLayout, y: number) {
  let low = 0;
  let high = tops.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (tops[middle]! <= y) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** Pages to keep drawn: the visible ones, and about a screen on either side. */
export function visiblePages(layout: PageLayout, scrollTop: number, viewHeight: number) {
  return {
    first: pageAt(layout, scrollTop - viewHeight),
    last: pageAt(layout, scrollTop + viewHeight * 2),
    current: pageAt(layout, scrollTop + viewHeight / 3),
  };
}

/** Where a point ends up when page sizes change, such as after a window resize. */
export function keepPlace(from: PageLayout, to: PageLayout, y: number) {
  const page = pageAt(from, y);
  const share = (y - from.tops[page]!) / from.heights[page]!;
  return to.tops[page]! + share * to.heights[page]!;
}
