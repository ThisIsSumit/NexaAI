import { expect, it } from "vitest";
import { findDocuments } from "./find-documents";
import { library } from "./sample-data";

const names = (query: string) => findDocuments(library, query).map(({ name }) => name);

it("lists every document until something is typed", () => {
  expect(names("  ")).toHaveLength(4);
});

it("finds documents by words in the name or the folder, whatever the case", () => {
  expect(names("lease agreement")).toEqual(["Lease_Agreement.pdf"]);
  expect(names("NOTES interview")).toEqual(["Interview_Notes.pdf"]);
  expect(names("housing")).toEqual(["Lease_Agreement.pdf", "Rent_Receipts.pdf"]);
  expect(names("nothing like this")).toEqual([]);
});

it("puts names that start with the text first", () => {
  expect(names("re")[0]).toBe("Rent_Receipts.pdf");
});
