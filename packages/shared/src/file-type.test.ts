import { expect, it } from "vitest";
import { matchesType } from "./file-type";
import { documentTypes } from "./uploads";

const { pdf, docx, txt, md } = documentTypes;
const bytes = (text: string) => new TextEncoder().encode(text);
const zip = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0]);

it("accepts files that are what they say", () => {
  expect(matchesType(pdf, bytes("%PDF-1.7\n"))).toBe(true);
  expect(matchesType(pdf, bytes("\ufeff\n%PDF-1.4"))).toBe(true);
  expect(matchesType(docx, zip)).toBe(true);
  expect(matchesType(txt, bytes("Sixty days, café"))).toBe(true);
  expect(matchesType(md, bytes("# Notes"))).toBe(true);
  expect(matchesType(txt, new Uint8Array([0xff, 0xfe, 0x68, 0]))).toBe(true);
});

it.each([
  ["a program named .pdf", pdf, bytes("MZ\u0090")],
  ["a web page named .pdf", pdf, bytes("<html><script>")],
  ["a PDF named .docx", docx, bytes("%PDF-1.7")],
  ["a PDF named .txt", txt, bytes("%PDF-1.7")],
  ["a Word file named .md", md, zip],
  ["a picture named .txt", txt, png],
  ["a program named .txt", txt, bytes("MZ")],
  ["an empty file named .pdf", pdf, new Uint8Array()],
])("rejects %s", (_name, mime, head) => {
  expect(matchesType(mime, head)).toBe(false);
});
