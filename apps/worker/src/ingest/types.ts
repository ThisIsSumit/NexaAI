import type { ChunkBbox } from "@nexa/shared";

export type Rect = Omit<ChunkBbox[number], "page">;

/** Where a run of characters sits on its page, as fractions of the page size. */
export interface TextSpan extends Rect {
  start: number;
  end: number;
}

export interface ParsedPage {
  /** Starts at 1. Null for formats without pages. */
  page: number | null;
  text: string;
  spans: TextSpan[];
}

export interface ParsedDocument {
  pages: ParsedPage[];
  pageCount: number | null;
}
