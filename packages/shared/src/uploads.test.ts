import { describe, expect, it } from "vitest";
import { createDocumentSchema, documentMimeFor, MAX_UPLOAD_BYTES } from "./uploads";

describe("createDocumentSchema", () => {
  const ok = (name: string, sizeBytes = 10) =>
    createDocumentSchema.safeParse({ name, sizeBytes }).success;

  it("accepts the four types, whatever the case", () => {
    for (const name of ["a.pdf", "B.PDF", "c.docx", "d.txt", "e.v2.md"])
      expect(ok(name)).toBe(true);
  });

  it("rejects other types and unsafe names", () => {
    for (const name of [
      "a.exe",
      "a.pdf.zip",
      "pdf",
      "a.doc",
      "a.constructor",
      "../a.pdf",
      "a\0.pdf",
    ])
      expect(ok(name), name).toBe(false);
  });

  it("enforces the size limit", () => {
    expect(ok("a.pdf", MAX_UPLOAD_BYTES)).toBe(true);
    expect(ok("a.pdf", MAX_UPLOAD_BYTES + 1)).toBe(false);
    expect(ok("a.pdf", 0)).toBe(false);
  });
});

it("maps names to types", () => {
  expect(documentMimeFor("notes.md")).toBe("text/markdown");
  expect(documentMimeFor("notes")).toBeNull();
});
