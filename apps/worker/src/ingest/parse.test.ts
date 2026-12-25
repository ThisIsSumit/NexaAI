import { chunkBboxSchema, documentTypes, MAX_DOCUMENT_PAGES } from "@nexa/shared";
import { Document, Packer, Paragraph } from "docx";
import { degrees, PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { chunkPages } from "./chunk";
import { parseDocument } from "./parse";

const { pdf, docx, txt, md } = documentTypes;
const bytes = (text: string) => new TextEncoder().encode(text);

async function makePdf(pages: string[], rotate = 0) {
  const file = await PDFDocument.create();
  for (const text of pages) {
    const page = file.addPage([600, 800]);
    page.setRotation(degrees(rotate));
    if (text) page.drawText(text, { x: 60, y: 700, size: 20 });
  }
  return file.save();
}

describe("PDF", () => {
  it("keeps page numbers and finds where text sits", async () => {
    const parsed = await parseDocument(pdf, await makePdf(["Hello notice", "Second page"]));
    expect(parsed.pageCount).toBe(2);
    const [first, second] = chunkPages(parsed.pages);
    expect(first).toMatchObject({ page: 1, text: "Hello notice" });
    expect(second).toMatchObject({ page: 2, text: "Second page" });
    // Drawn 60 pt from the left of 600, with its baseline 100 pt from the top of 800.
    const [box] = chunkBboxSchema.parse(first!.bbox);
    expect(box!.x).toBeCloseTo(0.1, 2);
    expect(box!.y).toBeLessThan(0.125);
    expect(box!.y).toBeGreaterThan(0.09);
    expect(box!.y + box!.height).toBeGreaterThan(0.125);
    expect(box!.width).toBeGreaterThan(0.15);
  });

  it("keeps boxes on the page when it is rotated", async () => {
    const parsed = await parseDocument(pdf, await makePdf(["Turned"], 90));
    const [box] = chunkBboxSchema.parse(chunkPages(parsed.pages)[0]!.bbox);
    expect(box!.height).toBeGreaterThan(box!.width);
    expect(box!.x).toBeGreaterThan(0.8);
  });

  it("explains what is wrong with files it cannot use", async () => {
    await expect(parseDocument(pdf, bytes("not a pdf"))).rejects.toThrow("damaged");
    await expect(parseDocument(pdf, await makePdf([""]))).rejects.toThrow("No text found");
    const long = await makePdf(new Array<string>(MAX_DOCUMENT_PAGES + 1).fill("x"));
    await expect(parseDocument(pdf, long)).rejects.toThrow("too long");
  });
});

describe("other formats", () => {
  it("reads DOCX", async () => {
    const file = new Document({ sections: [{ children: [new Paragraph("Sixty days")] }] });
    const parsed = await parseDocument(docx, await Packer.toBuffer(file));
    expect(parsed).toMatchObject({ pageCount: null, pages: [{ page: null }] });
    expect(parsed.pages[0]!.text).toContain("Sixty days");
    await expect(parseDocument(docx, bytes("nope"))).rejects.toThrow("damaged");
  });

  it("reads plain text in common encodings", async () => {
    const read = async (data: Uint8Array) => (await parseDocument(txt, data)).pages[0]!.text;
    expect(await read(bytes("café"))).toBe("café");
    expect(await read(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe("café");
    expect(await read(new Uint8Array([0xff, 0xfe, 0x68, 0, 0x69, 0]))).toBe("hi");
  });

  it("rejects binary, blank and overlong text", async () => {
    await expect(parseDocument(md, new Uint8Array([1, 0, 2]))).rejects.toThrow("plain text");
    await expect(parseDocument(txt, bytes(" \n "))).rejects.toThrow("no text");
    await expect(parseDocument(txt, bytes("a".repeat(2_000_001)))).rejects.toThrow("too long");
  });
});
