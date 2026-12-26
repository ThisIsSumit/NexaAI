import { z } from "zod";
import { chunkBboxSchema } from "./documents";
import { questionSchema } from "./search";

/** The model replies with exactly this when the sources do not hold the answer. */
export const NOT_FOUND = "This isn't in your documents.";

const plain = (text: string) =>
  text
    .replace(/[’‘]/g, "'")
    .replace(/[."*\s]+$/, "")
    .replace(/^["*\s]+/, "");

export const isNotFound = (answer: string) => plain(answer) === plain(NOT_FOUND);

/** True while a streamed answer could still turn out to be NOT_FOUND. */
export const mayBecomeNotFound = (partial: string) => plain(NOT_FOUND).startsWith(plain(partial));

export const chatRequestSchema = z.object({
  question: questionSchema,
  documentId: z.uuid("Invalid document id."),
  /** Leave out to start a new conversation. */
  conversationId: z.uuid("Invalid conversation id.").optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** A retrieved passage. Its number in the prompt is its position in the list, starting at 1. */
export const sourceSchema = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  documentName: z.string(),
  page: z.int().positive().nullable(),
  text: z.string(),
  charStart: z.int().nonnegative(),
  charEnd: z.int().positive(),
  bbox: chunkBboxSchema.nullable(),
});
export type Source = z.infer<typeof sourceSchema>;

/** What POST /api/chat streams, as Server-Sent Events. */
export const chatEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("start"),
    conversationId: z.uuid(),
    sources: z.array(sourceSchema),
  }),
  z.object({ type: z.literal("delta"), text: z.string() }),
  z.object({ type: z.literal("done"), followUps: z.array(z.string()) }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type ChatEvent = z.infer<typeof chatEventSchema>;

export const DEFAULT_CHAT_MODEL = "gemini-3.5-flash-lite";
const GEMINI_API = "https://generativelanguage.googleapis.com/v1beta";

export const chatEnvSchema = z.object({
  /** A Gemini key. May be blank, in which case chat explains that it is not set up. */
  LLM_API_KEY: z.string().default(""),
  CHAT_MODEL: z
    .string()
    .default("")
    .transform((model) => model || DEFAULT_CHAT_MODEL),
  /** Only the end-to-end tests change this, to use a stand-in for Gemini. */
  CHAT_API_URL: z.url().default(GEMINI_API),
});
