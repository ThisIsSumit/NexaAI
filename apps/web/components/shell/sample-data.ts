import type { LibraryFolder } from "./sidebar";

/** The library from the workspace design, for tests. */
export const library: LibraryFolder[] = [
  {
    id: "f1",
    name: "Lease & housing",
    documents: [
      { id: "d1", name: "Lease_Agreement.pdf", status: "ready" },
      { id: "d2", name: "Rent_Receipts.pdf", status: "ready" },
    ],
  },
  {
    id: "f2",
    name: "Research",
    documents: [
      { id: "d3", name: "Q3_Research.pdf", status: "chunking" },
      { id: "d4", name: "Interview_Notes.pdf", status: "ready" },
    ],
  },
];
