import type { DocumentStatus } from "@nexa/shared";

// Placeholder content from the workspace design. Real data replaces it in later phases.

interface LibraryFolder {
  name: string;
  documents: { name: string; status: DocumentStatus }[];
}

export const library: LibraryFolder[] = [
  {
    name: "Lease & housing",
    documents: [
      { name: "Lease_Agreement.pdf", status: "ready" },
      { name: "Rent_Receipts.pdf", status: "ready" },
    ],
  },
  {
    name: "Research",
    documents: [
      { name: "Q3_Research.pdf", status: "chunking" },
      { name: "Interview_Notes.pdf", status: "ready" },
    ],
  },
];

export const openDocument = {
  folder: "Lease & housing",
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
