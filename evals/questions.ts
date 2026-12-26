/** Questions with the page that answers them, checked by hand against the fixtures. */
export const documents = {
  lease: "Lease_Agreement.pdf",
  study: "Battery_Storage_Study.pdf",
} as const;

export interface Question {
  document: keyof typeof documents;
  question: string;
  page: number;
}

// Worded the way a reader would ask, not with the words of the document.
export const questions: Question[] = [
  {
    document: "lease",
    question: "How long before I leave do I have to tell the landlord?",
    page: 4,
  },
  { document: "lease", question: "How much could I lose if I move out early?", page: 5 },
  { document: "lease", question: "By how much can the rent go up if I renew?", page: 2 },
  { document: "lease", question: "What happens if I pay the rent late?", page: 3 },
  { document: "lease", question: "Is water included in what I pay?", page: 6 },
  { document: "lease", question: "The heating is broken. How fast must it be fixed?", page: 7 },
  { document: "lease", question: "Can the landlord come in without telling me first?", page: 8 },
  { document: "lease", question: "Can I have a big dog?", page: 9 },
  { document: "lease", question: "How long can a friend stay with me?", page: 10 },
  { document: "lease", question: "Do I need my own insurance, and for how much?", page: 11 },
  { document: "study", question: "Which town rents the most?", page: 4 },
  { document: "study", question: "Why was one of the batteries finished late?", page: 6 },
  { document: "study", question: "When during the day were the batteries filled up?", page: 7 },
  { document: "study", question: "How was the privacy of the households protected?", page: 8 },
  { document: "study", question: "Why did the battery help Coldharbor least?", page: 9 },
  { document: "study", question: "How much solar energy was no longer wasted?", page: 10 },
  { document: "study", question: "Did renters save less than people with solar panels?", page: 11 },
  { document: "study", question: "How many years will the batteries last?", page: 12 },
  { document: "study", question: "Who paid for the pilot?", page: 14 },
  { document: "study", question: "What size of battery should future sites have?", page: 16 },
];
