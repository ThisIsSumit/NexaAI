import { documentTypes, MAX_DOCUMENT_PAGES, type DocumentMime } from "@nexa/shared";
import mammoth from "mammoth";
import { getDocument, Util, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";
import { IngestError } from "./errors";
import type { ParsedDocument, ParsedPage, TextSpan } from "./types";

/** Formats without pages get an equivalent limit, using a dense page of text. */
const MAX_CHARS = MAX_DOCUMENT_PAGES * 4_000;
const TOO_LONG = `This document is too long. The limit is ${MAX_DOCUMENT_PAGES} pages.`;

/** Postgres cannot store null characters. Swapping one for a space keeps every offset right. */
const withoutNulls = (text: string) => text.replaceAll("\0", " ");

const clamp = (value: number) => Math.min(1, Math.max(0, value));

type Viewport = { transform: number[]; width: number; height: number };
type TextItem = { str: string; transform: number[]; width: number; height: number };

/** Boxes one piece of text. Handles rotated text and pages by boxing all four corners. */
function boxFor(item: TextItem, viewport: Viewport): Omit<TextSpan, "start" | "end"> | null {
  const [a, b, c, d, x, y] = Util.transform(viewport.transform, item.transform) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const along = Math.hypot(a, b);
  const up = Math.hypot(c, d);
  if (!along || !up || !item.width) return null;
  const right = [(a / along) * item.width, (b / along) * item.width] as const;
  // The origin is on the baseline. Letters like "g" hang about a fifth of their size below it.
  const top = [c * 0.85, d * 0.85] as const;
  const bottom = [c * -0.2, d * -0.2] as const;
  const xs = [top, bottom].flatMap((edge) => [x + edge[0], x + edge[0] + right[0]]);
  const ys = [top, bottom].flatMap((edge) => [y + edge[1], y + edge[1] + right[1]]);
  const left = clamp(Math.min(...xs) / viewport.width);
  const upper = clamp(Math.min(...ys) / viewport.height);
  const width = clamp(Math.max(...xs) / viewport.width) - left;
  const height = clamp(Math.max(...ys) / viewport.height) - upper;
  return width > 0 && height > 0 ? { x: left, y: upper, width, height } : null;
}

async function parsePdf(data: Uint8Array): Promise<ParsedDocument> {
  const task = getDocument({ data, verbosity: VerbosityLevel.ERRORS, disableFontFace: true });
  try {
    const pdf = await task.promise.catch((error: unknown) => {
      if (error instanceof Error && error.name === "PasswordException")
        throw new IngestError("This PDF is password protected. Remove the password and try again.");
      if (error instanceof Error && error.name === "InvalidPDFException")
        throw new IngestError("This PDF is damaged and can't be read.");
      throw error;
    });
    if (pdf.numPages > MAX_DOCUMENT_PAGES) throw new IngestError(TOO_LONG);

    const pages: ParsedPage[] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 }) as Viewport;
      const { items } = await page.getTextContent();
      let text = "";
      const spans: TextSpan[] = [];
      for (const item of items) {
        if (!("str" in item)) continue;
        const start = text.length;
        text += withoutNulls(item.str);
        const box = item.str.trim() ? boxFor(item, viewport) : null;
        if (box) spans.push({ start, end: text.length, ...box });
        if (item.hasEOL) text += "\n";
      }
      pages.push({ page: number, text, spans });
      page.cleanup();
    }
    return { pages, pageCount: pdf.numPages };
  } finally {
    await task.destroy();
  }
}

async function parseDocx(data: Uint8Array): Promise<ParsedDocument> {
  const result = await mammoth.extractRawText({ buffer: Buffer.from(data) }).catch(() => {
    throw new IngestError("This Word document is damaged and can't be read.");
  });
  return unpaged(result.value);
}

function parsePlainText(data: Uint8Array): ParsedDocument {
  const utf16 = data[0] === 0xff && data[1] === 0xfe;
  if (!utf16 && data.subarray(0, 8_192).includes(0))
    throw new IngestError("This file isn't plain text.");
  try {
    return unpaged(new TextDecoder(utf16 ? "utf-16le" : "utf-8", { fatal: true }).decode(data));
  } catch {
    // Older Windows files are usually in this encoding, which accepts any byte.
    return unpaged(new TextDecoder("windows-1252").decode(data));
  }
}

function unpaged(text: string): ParsedDocument {
  if (text.length > MAX_CHARS) throw new IngestError(TOO_LONG);
  return { pages: [{ page: null, text: withoutNulls(text), spans: [] }], pageCount: null };
}

export async function parseDocument(mime: DocumentMime, data: Uint8Array): Promise<ParsedDocument> {
  const parsed =
    mime === documentTypes.pdf
      ? await parsePdf(data)
      : mime === documentTypes.docx
        ? await parseDocx(data)
        : parsePlainText(data);
  if (!parsed.pages.some((page) => page.text.trim())) {
    throw new IngestError(
      mime === documentTypes.pdf
        ? "No text found in this PDF. Scanned pages aren't supported yet."
        : "This file has no text.",
    );
  }
  return parsed;
}
