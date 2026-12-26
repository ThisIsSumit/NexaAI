import { NotFoundError } from "@nexa/db";
import { chatEnvSchema, chatRequestSchema, parseEnv, type ChatEvent } from "@nexa/shared";
import { ApiError, withWorkspace } from "@/lib/api";
import { writeAnswer } from "@/lib/chat/answer";
import { ModelError, streamGemini } from "@/lib/chat/model";
import { limitMessage, overLimit } from "@/lib/chat/rate-limit";
import { search } from "@/lib/retrieval";
import { getRedis } from "@/lib/services";

const TITLE_LENGTH = 80;

/** Answers a question about one document. Streams the events in chatEventSchema. */
export function POST(request: Request) {
  return withWorkspace(async ({ user, workspace, data }) => {
    const body: unknown = await request.json().catch(() => {
      throw new ApiError(400, "Invalid request");
    });
    const { question, documentId, conversationId } = chatRequestSchema.parse(body);
    const wait = await overLimit(getRedis(), user.id!);
    if (wait !== null) throw new ApiError(429, limitMessage(wait));

    const document = await data.getDocument(documentId);
    if (!document) throw new NotFoundError("Document");
    if (document.status !== "ready")
      throw new ApiError(409, "This document is still being processed.");
    const existing = conversationId ? await data.getConversation(conversationId) : null;
    if (conversationId && existing?.documentId !== documentId)
      throw new NotFoundError("Conversation");

    const [history, results] = await Promise.all([
      existing ? data.listMessages(existing.id) : [],
      search(workspace.id, question, { documentIds: [documentId] }),
    ]);
    const sources = results.map((result) => ({
      id: result.id,
      documentId: result.documentId,
      documentName: result.documentName,
      page: result.page,
      text: result.text,
      charStart: result.charStart,
      charEnd: result.charEnd,
      bbox: result.bbox,
    }));
    const conversation =
      existing ??
      (await data.createConversation({ title: question.slice(0, TITLE_LENGTH), documentId }));
    const config = parseEnv(chatEnvSchema, process.env);

    const stopped = new AbortController();
    request.signal.addEventListener("abort", () => stopped.abort());
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: ChatEvent) => {
          if (!stopped.signal.aborted)
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        };
        try {
          send({ type: "start", conversationId: conversation.id, sources });
          await writeAnswer({
            question,
            sources,
            history,
            send,
            signal: stopped.signal,
            stream: (prompt, signal) =>
              streamGemini(
                prompt,
                { apiKey: config.LLM_API_KEY, model: config.CHAT_MODEL },
                signal,
              ),
            save: async (content, citations) => {
              // One after the other, so their times keep them in order.
              const message = { conversationId: conversation.id };
              await data.createMessage({ ...message, role: "user", content: question });
              await data.createMessage({ ...message, role: "assistant", content, citations });
            },
          });
        } catch (error) {
          const known = error instanceof ModelError;
          console.error("Chat failed:", error, known ? (error.cause ?? "") : "");
          const message = known ? error.message : "Something went wrong. Please try again.";
          send({ type: "error", message });
        }
        if (!stopped.signal.aborted) controller.close();
      },
      cancel: () => stopped.abort(),
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  });
}
