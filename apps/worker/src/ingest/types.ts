import type { TextSpan } from "@nexa/shared";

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
