import type { LibraryFolder } from "./sidebar";

// Placeholder content from the workspace design. The document and chat panes still show it, until
// the viewer and chat are built. The library is only used in tests.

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

export const openDocument = {
  name: "Lease_Agreement.pdf",
  location: "p. 4 · §7.2",
  sections: [
    {
      title: "7. Termination",
      clauses: [
        { text: "7.1 The tenant shall pay rent on or before the fifth day of each month." },
        {
          text: "7.2 Either party may end this lease with sixty (60) days' written notice to the other.",
          highlighted: true,
        },
        { text: "7.3 Notice must be delivered by email or registered post." },
      ],
    },
    {
      title: "9. Security deposit",
      clauses: [
        {
          text: "9.1 If the tenant leaves before the term ends, the landlord may keep one month's rent from the deposit.",
        },
        { text: "9.2 The balance is returned within thirty days of handover." },
      ],
    },
  ],
};

export const followUps = [
  "Can the rent go up during the lease?",
  "Summarize clause 7 in one line",
  "What counts as written notice?",
];
