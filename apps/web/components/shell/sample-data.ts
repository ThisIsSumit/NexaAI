import type { LibraryFolder } from "./use-live-library";

/** The library from the workspace design, for tests. */
export const library: LibraryFolder[] = [
  {
    id: "f1",
    name: "Lease & housing",
    documents: [
      { id: "d1", name: "Lease_Agreement.pdf", status: "ready", pageCount: 12 },
      { id: "d2", name: "Rent_Receipts.pdf", status: "ready", pageCount: 12 },
    ],
  },
  {
    id: "f2",
    name: "Research",
    documents: [
      { id: "d3", name: "Q3_Research.pdf", status: "chunking", pageCount: null },
      { id: "d4", name: "Interview_Notes.pdf", status: "ready", pageCount: 12 },
    ],
  },
];
