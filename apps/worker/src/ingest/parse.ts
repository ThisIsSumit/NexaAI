import { documentTypes, MAX_DOCUMENT_PAGES, readPageText, type DocumentMime } from "@nexa/shared";
import mammoth from "mammoth";
import { getDocument, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";
import { IngestError } from "./errors";
import type { ParsedDocument, ParsedPage } from "./types";

/** Formats without pages get an equivalent limit, using a dense page of text. */
const MAX_CHARS = MAX_DOCUMENT_PAGES * 4_000;
const TOO_LONG = `This document is too long. The limit is ${MAX_DOCUMENT_PAGES} pages.`;

/** Postgres cannot store null characters. Swapping one for a space keeps every offset right. */
const withoutNulls = (text: string) => text.replaceAll("\0", " ");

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
      const { items } = await page.getTextContent();
      pages.push({ page: number, ...readPageText(items, page.getViewport({ scale: 1 })) });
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
