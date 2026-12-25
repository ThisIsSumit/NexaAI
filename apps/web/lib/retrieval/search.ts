import { forWorkspace, type Database, type FoundChunk } from "@nexa/db";
import { questionSchema, searchOptionsSchema, type SearchOptions } from "@nexa/shared";
import { fuse } from "./fuse";

/** How many chunks each kind of search contributes. */
export const CANDIDATES = 30;

export interface SearchResult extends FoundChunk {
  /** Reciprocal Rank Fusion score. Only useful for comparing results of the same search. */
  score: number;
  /** Position in each search, starting at 1. Null when that search did not find the chunk. */
  vectorRank: number | null;
  keywordRank: number | null;
}

export interface SearchDeps {
  db: Database;
  embedQuery: (question: string) => Promise<number[]>;
}

/** Finds the passages of a workspace that best match a question, by meaning and by keyword. */
export async function search(
  workspaceId: string,
  question: string,
  options: SearchOptions,
  { db, embedQuery }: SearchDeps,
): Promise<SearchResult[]> {
  const text = questionSchema.parse(question);
  const { documentIds, k } = searchOptionsSchema.parse(options);
  const data = forWorkspace(db, workspaceId);
  const scope = { documentIds, limit: CANDIDATES };
  const [byMeaning, byKeyword] = await Promise.all([
    embedQuery(text).then((embedding) => data.searchByVector(embedding, scope)),
    data.searchByKeyword(text, scope),
  ]);
  return fuse([byMeaning, byKeyword], k).map(({ item, score, ranks }) => ({
    ...item,
    score,
    vectorRank: ranks[0] ?? null,
    keywordRank: ranks[1] ?? null,
  }));
}
