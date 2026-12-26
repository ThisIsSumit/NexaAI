import { documentTypes, type DocumentMime } from "./uploads";

/** How much of a file matchesType() needs. */
export const SNIFF_BYTES = 4_096;

const startsWith = (data: Uint8Array, signature: number[], at = 0) =>
  signature.every((byte, i) => data[at + i] === byte);

const ascii = (text: string) => [...text].map((character) => character.charCodeAt(0));
const PDF = ascii("%PDF-");
const ZIP = [0x50, 0x4b, 0x03, 0x04];
/** Files with these beginnings hold no null byte early on, so they could pass for text. */
const NOT_TEXT = [PDF, ZIP, ascii("GIF8"), ascii("{\\rtf"), ascii("MZ")];

/**
 * Checks that a file is what its name says, from its first bytes. The browser's type and the
 * extension are both chosen by whoever uploads it.
 */
export function matchesType(mime: DocumentMime, head: Uint8Array): boolean {
  if (mime === documentTypes.pdf) {
    // Readers accept a little junk before the header.
    for (let at = 0; at < Math.min(head.length, 1_024); at += 1)
      if (startsWith(head, PDF, at)) return true;
    return false;
  }
  if (mime === documentTypes.docx) return startsWith(head, ZIP);
  if (NOT_TEXT.some((signature) => startsWith(head, signature))) return false;
  const utf16 = startsWith(head, [0xff, 0xfe]);
  return utf16 || !head.subarray(0, SNIFF_BYTES).includes(0);
}

export function wrongTypeMessage(mime: DocumentMime) {
  if (mime === documentTypes.pdf) return "This file isn't a PDF, although its name ends in .pdf.";
  if (mime === documentTypes.docx) return "This file isn't a Word document.";
  return "This file isn't plain text.";
}
