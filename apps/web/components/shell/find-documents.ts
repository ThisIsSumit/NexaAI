import type { LibraryDocument, LibraryFolder } from "./use-live-library";

export interface FoundDocument extends LibraryDocument {
  folder: string;
}

/** File names use _ and - where people type spaces. */
const plain = (text: string) => text.toLowerCase().replace(/[\s_-]+/g, " ");

/** Documents whose name or folder has every word. Names that start with the text come first. */
export function findDocuments(library: LibraryFolder[], query: string): FoundDocument[] {
  const text = plain(query).trim();
  const words = text.split(" ");
  const found = library.flatMap(({ name: folder, documents }) =>
    documents
      .map((document) => ({ ...document, folder }))
      .filter(({ name }) => {
        const haystack = plain(`${name} ${folder}`);
        return words.every((word) => haystack.includes(word));
      }),
  );
  const startsWithText = ({ name }: FoundDocument) => Number(plain(name).startsWith(text));
  return found.sort((a, b) => startsWithText(b) - startsWithText(a));
}
