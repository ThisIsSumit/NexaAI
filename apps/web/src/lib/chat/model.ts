import { z } from "zod";
import { readEvents } from "../sse";
import type { Prompt } from "./prompt";

const API = "https://generativelanguage.googleapis.com/v1beta";
const TIMEOUT_MS = 60_000;

/** The answer could not be written. The message is shown to the user; `cause` is for the log. */
export class ModelError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ModelError";
  }
}

const chunkSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

function explain(status: number) {
  if (status === 429)
    return "The answer service has reached its limit for now. Please wait a minute and try again.";
  if (status === 400 || status === 401 || status === 403)
    return "The answer service refused the request. Check LLM_API_KEY and CHAT_MODEL.";
  if (status === 404) return "The answer service doesn't know this model. Check CHAT_MODEL.";
  return "The answer service is busy right now. Please try again.";
}

/** Streams the text of an answer from Gemini. */
export async function* streamGemini(
  { system, messages }: Prompt,
  { apiKey, model }: { apiKey: string; model: string },
  signal: AbortSignal,
): AsyncGenerator<string> {
  if (!apiKey) throw new ModelError("Chat isn't set up yet: LLM_API_KEY is missing.");
  try {
    const response = await fetch(
      `${API}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map(({ role, content }) => ({
            role: role === "assistant" ? "model" : "user",
            parts: [{ text: content }],
          })),
          generationConfig: { maxOutputTokens: 4_096 },
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      },
    );
    if (!response.ok || !response.body)
      throw new ModelError(explain(response.status), {
        cause: `Gemini answered ${response.status}: ${(await response.text()).slice(0, 500)}`,
      });
    for await (const data of readEvents(response.body)) {
      const parts = chunkSchema.parse(JSON.parse(data)).candidates?.[0]?.content?.parts ?? [];
      for (const { text, thought } of parts) if (text && !thought) yield text;
    }
  } catch (error) {
    if (error instanceof ModelError || signal.aborted) throw error;
    throw new ModelError(explain(503), { cause: error });
  }
}
