import { encode } from "gpt-tokenizer/encoding/cl100k_base";

// Text such as "<|endoftext|>" in a document is ordinary text, not a control token.
const options = { disallowedSpecial: new Set<string>() };

/** Counts tokens the way the embedding model does. */
export const countTokens = (text: string) => encode(text, options).length;
